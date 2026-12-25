// GitHub repository intake. Uses only the official REST API and
// raw.githubusercontent.com for the exact commit being audited. There is no
// simulated fallback: if GitHub cannot be reached, the audit fails honestly.

export interface ParsedGithubUrl {
  isValid: boolean;
  owner: string;
  repo: string;
  branch?: string;
  error?: string;
}

export type GithubErrorCode = "NOT_FOUND" | "RATE_LIMITED" | "TOO_LARGE" | "NETWORK" | "API_ERROR";

export class GithubError extends Error {
  constructor(message: string, public code: GithubErrorCode, public status?: number) {
    super(message);
    this.name = "GithubError";
  }
}

export interface RepoSnapshot {
  name: string;
  fullName: string;
  owner: string;
  description: string | null;
  branch: string;
  /** Full 40-character commit SHA the audit is pinned to. */
  commitSha: string;
  isPrivate: boolean;
  license: { key: string; name: string; spdxId: string } | null;
  /** Every blob path in the tree at commitSha. */
  files: string[];
  treeTruncated: boolean;
  readmePath?: string;
  /** Text contents of the files that were fetched (manifests, docs, selected source). */
  contents: Record<string, string>;
  /** Paths selected for scanning but skipped because of size limits. */
  skippedForSize: string[];
}

export const LIMITS = {
  maxRepoSizeKb: 300_000,
  maxSourceFiles: 60,
  maxFileBytes: 100_000,
  maxTotalBytes: 1_500_000,
  fetchConcurrency: 8,
  requestTimeoutMs: 15_000,
};

const NAME_PATTERN = /^[A-Za-z0-9_.-]{1,100}$/;

export function parseGithubUrl(rawUrl: string): ParsedGithubUrl {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { isValid: false, owner: "", repo: "", error: "Repository URL cannot be empty." };
  }

  const cleaned = rawUrl.trim();
  // Supports https://github.com/owner/repo(.git)(/tree/branch) and git@github.com:owner/repo.git
  const match = cleaned.match(
    /^(?:https?:\/\/(?:www\.)?github\.com\/|git@github\.com:)([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:\/tree\/([A-Za-z0-9_./-]+?))?\/?(?:[?#].*)?$/i
  );

  if (!match) {
    return {
      isValid: false,
      owner: "",
      repo: "",
      error: "Invalid GitHub repository URL. Expected https://github.com/owner/repo",
    };
  }

  const owner = match[1];
  const repo = match[2].replace(/\.git$/, "");
  const branch = match[3];

  if (!NAME_PATTERN.test(owner) || !NAME_PATTERN.test(repo) || owner.startsWith(".") || repo === "." || repo === "..") {
    return { isValid: false, owner: "", repo: "", error: "Could not extract a valid repository owner and name." };
  }
  if (branch && branch.split("/").some((seg) => seg === ".." || seg === "")) {
    return { isValid: false, owner: "", repo: "", error: "Invalid branch name in URL." };
  }

  return { isValid: true, owner, repo, branch };
}

function githubHeaders(accept = "application/vnd.github+json"): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: accept,
    "User-Agent": "NEMO-JUDGE-AuditEngine/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const token = process.env.GITHUB_TOKEN;
  if (token && !token.startsWith("your_")) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function githubFetch(url: string, accept?: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LIMITS.requestTimeoutMs);
  try {
    return await fetch(url, { headers: githubHeaders(accept), signal: controller.signal, cache: "no-store" });
  } catch (err: any) {
    throw new GithubError(`Could not reach GitHub (${err?.name === "AbortError" ? "timeout" : err?.message}).`, "NETWORK");
  } finally {
    clearTimeout(timer);
  }
}

function raiseForStatus(res: Response, what: string): never {
  if (res.status === 404) {
    throw new GithubError(`${what} was not found, or the repository is private. Only public repositories are supported.`, "NOT_FOUND", 404);
  }
  if (res.status === 403 || res.status === 429) {
    const reset = res.headers.get("x-ratelimit-reset");
    const when = reset ? ` Rate limit resets at ${new Date(Number(reset) * 1000).toISOString()}.` : "";
    throw new GithubError(`GitHub API rate limit reached.${when} Set GITHUB_TOKEN to raise the limit.`, "RATE_LIMITED", res.status);
  }
  throw new GithubError(`GitHub API error (${res.status}) while reading ${what}.`, "API_ERROR", res.status);
}

const SOURCE_EXTENSIONS = /\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|kt|rb|php|cs|swift|toml|ya?ml|json|ipynb|env\.example|sh)$/i;
const EXCLUDED_DIRS = /(^|\/)(node_modules|dist|build|out|\.next|vendor|venv|\.venv|__pycache__|coverage|\.git)\//;
const LOCKFILES = /(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock|poetry\.lock|uv\.lock|Cargo\.lock|bun\.lockb)$/;
const PRIORITY_HINTS = /(nemotron|nebius|llm|model|ai|agent|client|provider|config|api|inference|openai|chat)/i;

const ALWAYS_FETCH = [
  /^package\.json$/,
  /^pyproject\.toml$/,
  /^requirements[\w-]*\.txt$/,
  /^\.env\.(example|sample|template)$/,
  /^\.github\/workflows\/[^/]+\.ya?ml$/,
];

/** Picks which files to download, most relevant first. Pure function for testing. */
export function selectFilesToFetch(
  tree: { path: string; size?: number }[],
  readmePath?: string
): { selected: string[]; skippedForSize: string[] } {
  const skippedForSize: string[] = [];
  const maxMandatory = 20;
  const mandatoryAll = tree.filter((t) => ALWAYS_FETCH.some((re) => re.test(t.path)) || t.path === readmePath);
  const mandatory = mandatoryAll.slice(0, maxMandatory);
  const mandatorySet = new Set(mandatory.map((t) => t.path));
  const candidates = tree
    .filter((t) => !mandatorySet.has(t.path))
    .filter((t) => SOURCE_EXTENSIONS.test(t.path) && !EXCLUDED_DIRS.test(t.path) && !LOCKFILES.test(t.path))
    .sort((a, b) => {
      const pa = PRIORITY_HINTS.test(a.path) ? 0 : 1;
      const pb = PRIORITY_HINTS.test(b.path) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return a.path.split("/").length - b.path.split("/").length;
    });

  const selected: string[] = [];
  let total = 0;
  for (const item of [...mandatory, ...candidates]) {
    if (selected.length >= LIMITS.maxSourceFiles + mandatory.length) break;
    const size = item.size ?? 0;
    if (size > LIMITS.maxFileBytes || total + size > LIMITS.maxTotalBytes) {
      skippedForSize.push(item.path);
      continue;
    }
    selected.push(item.path);
    total += size;
  }
  return { selected, skippedForSize };
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Collects the repository snapshot used by an audit: metadata, the commit SHA,
 * the full file tree and the contents of relevant files at that exact commit.
 */
export async function fetchRepoSnapshot(owner: string, repo: string, branch?: string): Promise<RepoSnapshot> {
  if (!NAME_PATTERN.test(owner) || !NAME_PATTERN.test(repo)) {
    throw new GithubError("Invalid repository owner or name.", "API_ERROR");
  }
  const base = `https://api.github.com/repos/${owner}/${repo}`;

  const repoRes = await githubFetch(base);
  if (!repoRes.ok) raiseForStatus(repoRes, `Repository ${owner}/${repo}`);
  const repoJson = await repoRes.json();

  if (typeof repoJson.size === "number" && repoJson.size > LIMITS.maxRepoSizeKb) {
    throw new GithubError(
      `Repository is ${Math.round(repoJson.size / 1024)} MB, above the ${Math.round(LIMITS.maxRepoSizeKb / 1024)} MB audit limit.`,
      "TOO_LARGE"
    );
  }

  const targetBranch: string = branch || repoJson.default_branch || "main";
  const commitRes = await githubFetch(`${base}/commits/${encodeURIComponent(targetBranch)}`);
  if (!commitRes.ok) raiseForStatus(commitRes, `Branch "${targetBranch}"`);
  const commitJson = await commitRes.json();
  const commitSha: string = commitJson.sha;

  const treeRes = await githubFetch(`${base}/git/trees/${commitSha}?recursive=1`);
  if (!treeRes.ok) raiseForStatus(treeRes, "Repository file tree");
  const treeJson = await treeRes.json();
  const blobs: { path: string; size?: number }[] = (treeJson.tree || [])
    .filter((t: any) => t.type === "blob" && typeof t.path === "string")
    .map((t: any) => ({ path: t.path, size: t.size }));

  const readmePath = blobs.map((b) => b.path).find((p) => /^readme(\.(md|markdown|rst|txt))?$/i.test(p));
  const { selected, skippedForSize } = selectFilesToFetch(blobs, readmePath);

  const contents: Record<string, string> = {};
  await mapWithConcurrency(selected, LIMITS.fetchConcurrency, async (path) => {
    const encoded = path.split("/").map(encodeURIComponent).join("/");
    const res = await githubFetch(`https://raw.githubusercontent.com/${owner}/${repo}/${commitSha}/${encoded}`, "text/plain");
    if (res.ok) {
      const text = await res.text();
      // Skip binary-looking content.
      if (!text.includes("\u0000")) contents[path] = text;
    }
  });

  return {
    name: repoJson.name,
    fullName: repoJson.full_name,
    owner: repoJson.owner?.login || owner,
    description: repoJson.description ?? null,
    branch: targetBranch,
    commitSha,
    isPrivate: Boolean(repoJson.private),
    license: repoJson.license
      ? { key: repoJson.license.key, name: repoJson.license.name, spdxId: repoJson.license.spdx_id || repoJson.license.key }
      : null,
    files: blobs.map((b) => b.path),
    treeTruncated: Boolean(treeJson.truncated),
    readmePath,
    contents,
    skippedForSize,
  };
}

/** Lightweight metadata lookup used when a submission is created. */
export async function fetchRepoMetadata(owner: string, repo: string) {
  const res = await githubFetch(`https://api.github.com/repos/${owner}/${repo}`);
  if (!res.ok) raiseForStatus(res, `Repository ${owner}/${repo}`);
  const json = await res.json();
  return {
    name: json.name as string,
    description: (json.description as string | null) ?? null,
    defaultBranch: (json.default_branch as string) || "main",
    isPrivate: Boolean(json.private),
    license: json.license ? { name: json.license.name as string, spdxId: (json.license.spdx_id || json.license.key) as string } : null,
  };
}
