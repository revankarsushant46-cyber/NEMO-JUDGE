// Deterministic requirement checks. Every result is computed from the
// repository snapshot or submission fields; nothing here calls a model.

import {
  AuditFinding,
  EvidenceRecord,
  FindingSeverity,
  FindingStatus,
  RequirementCriterion,
  RequirementProfile,
  Submission,
  SubmissionStats,
} from "@/types";
import type { RepoSnapshot } from "./github";
import type { UrlProbe } from "./url-probe";

/** SPDX identifiers of common OSI-approved licences (https://opensource.org/licenses). */
export const OSI_APPROVED_SPDX = new Set(
  [
    "MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "GPL-2.0", "GPL-2.0-only", "GPL-2.0-or-later",
    "GPL-3.0", "GPL-3.0-only", "GPL-3.0-or-later", "LGPL-2.1", "LGPL-2.1-only", "LGPL-2.1-or-later",
    "LGPL-3.0", "LGPL-3.0-only", "LGPL-3.0-or-later", "AGPL-3.0", "AGPL-3.0-only", "AGPL-3.0-or-later",
    "MPL-2.0", "ISC", "EPL-2.0", "0BSD", "Unlicense", "Zlib", "BSL-1.0", "MIT-0", "UPL-1.0", "EUPL-1.2",
    "Artistic-2.0", "CDDL-1.0", "OSL-3.0", "PostgreSQL", "NCSA",
  ].map((s) => s.toLowerCase())
);

export function isOsiApproved(spdxId?: string | null): boolean {
  if (!spdxId) return false;
  return OSI_APPROVED_SPDX.has(spdxId.toLowerCase());
}

export interface Excerpt {
  filePath: string;
  line: number;
  text: string;
}

/** Finds matching lines in the given files and returns them with 1-based line numbers. */
export function findInFiles(
  contents: Record<string, string>,
  pattern: RegExp,
  opts: { maxHits?: number; include?: (path: string) => boolean } = {}
): Excerpt[] {
  const hits: Excerpt[] = [];
  const maxHits = opts.maxHits ?? 5;
  const re = new RegExp(pattern.source, pattern.flags.replace("g", ""));
  for (const [path, text] of Object.entries(contents)) {
    if (opts.include && !opts.include(path)) continue;
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (re.test(lines[i])) {
        hits.push({ filePath: path, line: i + 1, text: lines[i].trim().slice(0, 240) });
        if (hits.length >= maxHits) return hits;
      }
    }
  }
  return hits;
}

const isDocFile = (p: string) => /\.(md|markdown|rst|txt)$/i.test(p) || /^readme/i.test(p.split("/").pop() || "");
const isSourceFile = (p: string) => !isDocFile(p);

// Nemotron, or other NVIDIA open model families published under the nvidia/ namespace.
// Deliberately excludes container images such as nvidia/cuda or nvcr.io/nvidia/tritonserver.
export const NVIDIA_MODEL_PATTERN = /nemotron|nvidia\/(cosmos|parakeet|canary|llama|mistral|nv-embed|nv-rerank|gr00t|nvclip|riva)[\w.-]*/i;
export const NEBIUS_PATTERN = /tokenfactory\.nebius\.com|studio\.nebius\.(ai|com)|api\.nebius\.(ai|com)|nebius/i;

/** Classifies README coverage of install, configuration and run instructions. */
export function analyzeReadme(readme: string): {
  install?: Excerpt;
  configure?: Excerpt;
  run?: Excerpt;
} {
  const one = (re: RegExp) => findInFiles({ "README.md": readme }, re, { maxHits: 1 })[0];
  return {
    install:
      one(/^#{1,6}\s.*(install|setup|set up|getting started|quick ?start|prerequisite)/i) ||
      one(/\b(npm|pnpm|yarn|bun) (i|install|ci)\b|pip install|poetry install|uv sync|cargo build|go mod download/i),
    configure:
      one(/^#{1,6}\s.*(config|environment|env var|\.env|credentials|api key)/i) || one(/\.env(\.example|\.local)?\b|export [A-Z_]+=/),
    run:
      one(/^#{1,6}\s.*(run|usage|start|launch|develop|deploy)/i) ||
      one(/\b(npm|pnpm|yarn|bun) (run )?(dev|start)\b|python3? [\w/.-]+\.py|uvicorn |streamlit run|docker compose up|flask run|cargo run|go run/i),
  };
}

function evidenceFromExcerpt(id: string, ex: Excerpt, description: string): EvidenceRecord {
  return {
    id,
    kind: "FILE_EXCERPT",
    filePath: ex.filePath,
    startLine: ex.line,
    endLine: ex.line,
    snippet: ex.text,
    description,
  };
}

interface CheckResult {
  status: FindingStatus;
  title: string;
  summary: string;
  reasoning: string;
  evidence: EvidenceRecord[];
  action: string;
  uncertainties?: string;
  humanReview?: boolean;
}

function severityFor(status: FindingStatus, criterion: RequirementCriterion): FindingSeverity {
  if (status === "VERIFIED" || status === "NOT_APPLICABLE") return "INFO";
  if (status === "NOT_VERIFIED") return criterion.mandatory ? "MEDIUM" : "LOW";
  if (status === "PARTIAL") return criterion.severity === "CRITICAL" ? "HIGH" : criterion.severity;
  return criterion.severity;
}

/**
 * Runs every deterministic and reproducibility criterion of the profile that
 * applies to the submission's track. AI-assisted criteria are not handled here.
 */
export function runDeterministicChecks(
  snapshot: RepoSnapshot,
  submission: Pick<Submission, "track" | "tagline" | "demoUrl" | "videoUrl">,
  profile: RequirementProfile,
  probes?: { demo?: UrlProbe; video?: UrlProbe }
): { findings: AuditFinding[]; evidence: EvidenceRecord[] } {
  const findings: AuditFinding[] = [];
  const allEvidence: EvidenceRecord[] = [];
  let evd = 0;
  const nextId = () => `EVD-${String(++evd).padStart(3, "0")}`;
  const files = snapshot.files;
  const readme = snapshot.readmePath ? snapshot.contents[snapshot.readmePath] || "" : "";
  const scannedSource = Object.keys(snapshot.contents).filter(isSourceFile);
  const scanNote = `${scannedSource.length} of ${files.length} files were scanned${snapshot.treeTruncated ? " (GitHub truncated the tree)" : ""}.`;

  const checks: Record<string, () => CheckResult> = {
    "REQ-01": () =>
      snapshot.isPrivate
        ? {
            status: "CONTRADICTED",
            title: "Repository is private",
            summary: "GitHub reports this repository as private.",
            reasoning: "The rules require a public repository that judges can access.",
            evidence: [{ id: nextId(), kind: "REPO_METADATA", description: "GitHub API: private = true", url: `https://github.com/${snapshot.fullName}` }],
            action: "Make the repository public in GitHub → Settings → General → Danger Zone.",
          }
        : {
            status: "VERIFIED",
            title: "Repository is public",
            summary: `GitHub reports ${snapshot.fullName} as public.`,
            reasoning: "Read from the GitHub repository API without credentials.",
            evidence: [{ id: nextId(), kind: "REPO_METADATA", description: "GitHub API: private = false", url: `https://github.com/${snapshot.fullName}` }],
            action: "No action needed. Keep it public through the judging period.",
          },

    "REQ-02": () => {
      const lic = snapshot.license;
      const licFile = files.find((f) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(f));
      if (lic && isOsiApproved(lic.spdxId)) {
        return {
          status: "VERIFIED",
          title: `OSI-approved licence declared (${lic.spdxId})`,
          summary: `GitHub detected ${lic.name} (${lic.spdxId}), which is OSI-approved.`,
          reasoning: "SPDX identifier from the GitHub licence API matched the OSI-approved list.",
          evidence: [{ id: nextId(), kind: "FILE", filePath: licFile || "LICENSE", description: `GitHub licence detection: ${lic.spdxId}` }],
          action: "No action needed.",
        };
      }
      if (lic && lic.spdxId && lic.spdxId !== "NOASSERTION") {
        return {
          status: "CONTRADICTED",
          title: `Licence ${lic.spdxId} is not on the OSI-approved list`,
          summary: `GitHub detected ${lic.name}, which is not recognised as OSI-approved.`,
          reasoning: "The rules require an open-source licence.",
          evidence: [{ id: nextId(), kind: "FILE", filePath: licFile || "LICENSE", description: `GitHub licence detection: ${lic.spdxId}` }],
          action: "Switch to an OSI-approved licence such as MIT or Apache-2.0.",
          humanReview: true,
        };
      }
      if (licFile) {
        return {
          status: "PARTIAL",
          title: "Licence file found but not recognised",
          summary: `${licFile} exists, but GitHub could not identify the licence.`,
          reasoning: "GitHub returned no SPDX identifier (NOASSERTION or none).",
          evidence: [{ id: nextId(), kind: "FILE", filePath: licFile, description: "Licence file present, licence not identified." }],
          action: "Use the unmodified text of an OSI-approved licence so it can be identified automatically.",
          humanReview: true,
        };
      }
      return {
        status: "MISSING",
        title: "No licence found",
        summary: "No LICENSE file or GitHub-detected licence was found.",
        reasoning: "Searched the repository root for LICENSE/LICENCE/COPYING and queried the GitHub licence API.",
        evidence: [{ id: nextId(), kind: "ABSENCE", description: "No licence file in the repository root." }],
        action: "Add a LICENSE file with the MIT or Apache-2.0 text at the repository root.",
      };
    },

    "REQ-03": () => {
      if (!readme) {
        return {
          status: "MISSING",
          title: "No README found",
          summary: "The repository root has no README.",
          reasoning: "Searched for README, README.md, README.rst and README.txt.",
          evidence: [{ id: nextId(), kind: "ABSENCE", description: "No README in the repository root." }],
          action: "Add a README.md with Installation, Configuration and Running sections.",
        };
      }
      const r = analyzeReadme(readme);
      const path = snapshot.readmePath!;
      const fix = (ex?: Excerpt) => ex && { ...ex, filePath: path };
      const parts: [string, Excerpt | undefined][] = [
        ["installation", fix(r.install)],
        ["configuration", fix(r.configure)],
        ["run instructions", fix(r.run)],
      ];
      const found = parts.filter(([, ex]) => ex);
      const missing = parts.filter(([, ex]) => !ex).map(([n]) => n);
      const evidence = found.map(([name, ex]) => evidenceFromExcerpt(nextId(), ex!, `README ${name}`));
      const status: FindingStatus = missing.length === 0 ? "VERIFIED" : found.length === 0 ? "MISSING" : "PARTIAL";
      return {
        status,
        title:
          status === "VERIFIED"
            ? "README covers installation, configuration and running"
            : `README is missing ${missing.join(" and ")}`,
        summary:
          status === "VERIFIED"
            ? "Installation, configuration and run instructions were found in the README."
            : `Found: ${found.map(([n]) => n).join(", ") || "none"}. Not found: ${missing.join(", ")}.`,
        reasoning: "Matched README headings and common command patterns (npm/pnpm/pip install, .env, dev/start commands).",
        evidence,
        action:
          status === "VERIFIED"
            ? "No action needed."
            : `Add ${missing.map((m) => `a "${m}" section`).join(", ")} with exact copyable commands (for example \`pnpm install\`, \`cp .env.example .env\`, \`pnpm dev\`).`,
        uncertainties: "Pattern matching can miss unusual wording; a judge can confirm in the README.",
      };
    },

    "REQ-04": () => {
      const env = files.find((f) => /(^|\/)\.env\.(example|sample|template)$/.test(f));
      return env
        ? {
            status: "VERIFIED",
            title: "Environment template present",
            summary: `${env} documents the required environment variables.`,
            reasoning: "Found an environment template file in the tree.",
            evidence: [{ id: nextId(), kind: "FILE", filePath: env, description: "Environment variable template." }],
            action: "Make sure it contains placeholders only, never real keys.",
          }
        : {
            status: "MISSING",
            title: "No environment template",
            summary: "No .env.example, .env.sample or .env.template was found.",
            reasoning: "Searched the whole tree.",
            evidence: [{ id: nextId(), kind: "ABSENCE", description: "No environment template file." }],
            action: "Add a .env.example listing every required variable with placeholder values (e.g. NEBIUS_API_KEY=your_key_here).",
          };
    },

    "REQ-05": () => techCheck("NVIDIA open model", NVIDIA_MODEL_PATTERN, "an NVIDIA model identifier such as nvidia/Nemotron-3-Ultra-550b-a55b"),
    "REQ-06": () => techCheck("Nebius", NEBIUS_PATTERN, "the Nebius Token Factory base URL https://api.tokenfactory.nebius.com/v1"),

    "REQ-07": () => urlCheck(submission.demoUrl, "demo", "Add the public URL of the deployed demo or test build to the submission."),
    "REQ-08": () => urlCheck(submission.videoUrl, "video", "Record a ~3 minute walkthrough, upload it publicly (e.g. YouTube) and add the link."),

    "REQ-09": () => {
      const text = (submission.tagline || "").trim() || snapshot.description || "";
      return text.length >= 40
        ? {
            status: "VERIFIED",
            title: "Project description provided",
            summary: `Description of ${text.length} characters provided.`,
            reasoning: "Length check only; quality is for the judges.",
            evidence: [{ id: nextId(), kind: "SUBMISSION_FIELD", snippet: text.slice(0, 240), description: "Submission description." }],
            action: "No action needed.",
          }
        : {
            status: text ? "PARTIAL" : "MISSING",
            title: text ? "Project description is very short" : "No project description",
            summary: text ? `Description is only ${text.length} characters.` : "Neither the submission nor the repository has a description.",
            reasoning: "A meaningful description is expected to be at least 40 characters.",
            evidence: [{ id: nextId(), kind: text ? "SUBMISSION_FIELD" : "ABSENCE", snippet: text || undefined, description: "Submission description." }],
            action: "Describe the problem, what the project does and how it uses Nemotron on Nebius in 2–3 sentences.",
          };
    },

    "REQ-10": () => {
      const node = files.includes("package.json");
      const nodeLock = files.find((f) => /^(pnpm-lock\.yaml|package-lock\.json|yarn\.lock|bun\.lockb)$/.test(f));
      const py = files.find((f) => /^(pyproject\.toml|requirements[\w-]*\.txt|setup\.py|Pipfile)$/.test(f));
      const pyLock = files.find((f) => /^(poetry\.lock|uv\.lock|Pipfile\.lock)$/.test(f));
      const manifests = [node ? "package.json" : null, py].filter(Boolean) as string[];
      const locks = [nodeLock, pyLock].filter(Boolean) as string[];
      if (manifests.length === 0) {
        return {
          status: "MISSING",
          title: "No dependency manifest",
          summary: "No package.json, pyproject.toml or requirements.txt in the repository root.",
          reasoning: "Searched the repository root for common manifests.",
          evidence: [{ id: nextId(), kind: "ABSENCE", description: "No dependency manifest in the root." }],
          action: "Declare dependencies in package.json or requirements.txt / pyproject.toml.",
        };
      }
      const pinned = locks.length > 0 || (py && /requirements/.test(py));
      return {
        status: pinned ? "VERIFIED" : "PARTIAL",
        title: pinned ? "Dependencies declared and pinned" : "Dependencies declared without a lockfile",
        summary: `Manifest: ${manifests.join(", ")}. Lockfile: ${locks.join(", ") || "none"}.`,
        reasoning: "A lockfile makes installs reproducible.",
        evidence: [...manifests, ...locks].map((f) => ({ id: nextId(), kind: "FILE" as const, filePath: f, description: "Dependency file." })),
        action: pinned ? "No action needed." : "Commit the lockfile generated by your package manager.",
      };
    },

    "REQ-11": () => {
      const tests = files.filter(
        (f) => !/node_modules\//.test(f) && /(\.(test|spec)\.[a-z]+$|(^|\/)test_[^/]+\.py$|_test\.(py|go)$|(^|\/)(tests?|__tests__)\/)/i.test(f)
      );
      return tests.length
        ? {
            status: "VERIFIED",
            title: `${tests.length} test file${tests.length === 1 ? "" : "s"} found`,
            summary: "Automated tests exist in the repository.",
            reasoning: "Matched common test file naming conventions. Presence only; tests were not executed.",
            evidence: tests.slice(0, 5).map((f) => ({ id: nextId(), kind: "FILE" as const, filePath: f, description: "Test file." })),
            action: "Document the test command in the README.",
            uncertainties: "Tests were found but not run, so whether they pass is not verified.",
          }
        : {
            status: "MISSING",
            title: "No automated tests found",
            summary: "No files matching common test conventions were found.",
            reasoning: "Searched for *.test.*, *.spec.*, test_*.py and tests/ directories.",
            evidence: [{ id: nextId(), kind: "ABSENCE", description: "No test files in the tree." }],
            action: "Add tests for the core logic, e.g. with vitest or pytest, and a `test` script.",
          };
    },

    "REQ-12": () => {
      const ci = files.filter((f) => /^\.github\/workflows\/[^/]+\.ya?ml$|^\.gitlab-ci\.yml$|^\.circleci\//.test(f));
      return ci.length
        ? {
            status: "VERIFIED",
            title: "CI workflow configured",
            summary: `${ci.length} CI configuration file(s) found.`,
            reasoning: "Presence only; workflow results were not checked.",
            evidence: ci.slice(0, 3).map((f) => ({ id: nextId(), kind: "FILE" as const, filePath: f, description: "CI configuration." })),
            action: "No action needed.",
          }
        : {
            status: "MISSING",
            title: "No CI configuration",
            summary: "No GitHub Actions, GitLab CI or CircleCI configuration was found.",
            reasoning: "Searched .github/workflows, .gitlab-ci.yml and .circleci.",
            evidence: [{ id: nextId(), kind: "ABSENCE", description: "No CI configuration." }],
            action: "Add a GitHub Actions workflow that installs dependencies and runs the tests.",
          };
    },

    "REQ-13": () => ({
      status: "NOT_VERIFIED",
      title: "Build and tests not reproduced",
      summary: "No isolated runner is configured, so the build was not attempted.",
      reasoning: "NEMO-JUDGE never runs repository code on the application host. Not attempted is different from failed.",
      evidence: [],
      action: "See the execution plan in the Reproducibility Lab. Judges can rely on the demo link meanwhile.",
      humanReview: true,
    }),
  };

  function techCheck(label: string, pattern: RegExp, example: string): CheckResult {
    const codeHits = findInFiles(snapshot.contents, pattern, { maxHits: 3, include: isSourceFile });
    const docHits = findInFiles(snapshot.contents, pattern, { maxHits: 1, include: isDocFile });
    if (codeHits.length) {
      return {
        status: "VERIFIED",
        title: `${label} referenced in source code`,
        summary: `Found ${codeHits.length} reference${codeHits.length === 1 ? "" : "s"} in ${[...new Set(codeHits.map((h) => h.filePath))].join(", ")}.`,
        reasoning: `Searched ${scannedSource.length} source and configuration files for ${label} identifiers.`,
        evidence: codeHits.map((h) => evidenceFromExcerpt(nextId(), h, `${label} reference in source.`)),
        action: "No action needed. Show the integration working in the demo video.",
        uncertainties: "A code reference shows the integration exists; it does not prove the deployed demo calls it at runtime.",
      };
    }
    if (docHits.length) {
      return {
        status: "MISSING",
        title: `${label} claimed in docs, not found in scanned code`,
        summary: `The documentation mentions ${label}, but no reference was found in the scanned source files.`,
        reasoning: `${scanNote} Absence of evidence in scanned files is not proof the integration is absent.`,
        evidence: [
          evidenceFromExcerpt(nextId(), docHits[0], `${label} mentioned in documentation.`),
          { id: nextId(), kind: "ABSENCE", description: `No ${label} reference in ${scannedSource.length} scanned source files.` },
        ],
        action: `Make sure the integration code is committed and references ${example}.`,
        uncertainties: snapshot.skippedForSize.length ? `${snapshot.skippedForSize.length} file(s) were skipped for size.` : undefined,
        humanReview: true,
      };
    }
    return {
      status: "MISSING",
      title: `No ${label} usage evidence found`,
      summary: `Neither the documentation nor the scanned source files reference ${label}.`,
      reasoning: `${scanNote} This is a mandatory requirement of the event.`,
      evidence: [{ id: nextId(), kind: "ABSENCE", description: `No ${label} reference found.` }],
      action: `Integrate ${label} and reference ${example} in code and in the README.`,
      humanReview: true,
    };
  }

  function urlCheck(url: string | undefined, label: string, action: string): CheckResult {
    if (!url) {
      return {
        status: "MISSING",
        title: `No ${label} link supplied`,
        summary: `The submission has no ${label} URL.`,
        reasoning: "Checked the submission fields.",
        evidence: [{ id: nextId(), kind: "ABSENCE", description: `Submission ${label} URL is empty.` }],
        action,
      };
    }
    let valid = false;
    try {
      const u = new URL(url);
      valid = u.protocol === "https:" || u.protocol === "http:";
    } catch {}
    const Label = `${label[0].toUpperCase()}${label.slice(1)}`;
    const probe = probes?.[label as "demo" | "video"];
    if (valid && probe) {
      const ev: EvidenceRecord = {
        id: nextId(),
        kind: "SUBMISSION_FIELD",
        url,
        description:
          probe.status === "REACHABLE"
            ? `Link check: HTTP ${probe.httpStatus}${probe.finalUrl !== url ? ` after redirect to ${probe.finalUrl}` : ""}.`
            : `Link check: ${probe.reason}`,
      };
      if (probe.status === "REACHABLE") {
        return {
          status: "VERIFIED",
          title: `${Label} link responds (HTTP ${probe.httpStatus})`,
          summary: `The ${label} URL responded during the audit.`,
          reasoning: "Fetched from the server with SSRF protection (public addresses only, no credentials, 8 s timeout).",
          evidence: [ev],
          action: "No action needed. Keep it online through the judging period.",
          uncertainties: `A response shows the link is live; it does not show the ${label === "demo" ? "demo works end to end" : "video length or content"}.`,
          humanReview: label === "demo",
        };
      }
      if (probe.status === "BLOCKED") {
        return {
          status: "CONTRADICTED",
          title: `${Label} link is not publicly reachable`,
          summary: probe.reason,
          reasoning: "Judges need a public link. Private, local and non-standard-port URLs are not fetched.",
          evidence: [ev],
          action: `Use a public https:// URL for the ${label}.`,
        };
      }
      return {
        status: "PARTIAL",
        title: `${Label} link did not respond`,
        summary: `A ${label} URL is supplied, but it did not respond during the audit: ${probe.reason}`,
        reasoning: "A single failed check can be a temporary outage, so this is not treated as proof the link is broken.",
        evidence: [ev],
        action: `Check that the ${label} link opens in a private window, then re-run the audit.`,
        humanReview: true,
      };
    }
    return valid
      ? {
          status: "PARTIAL",
          title: `${label[0].toUpperCase()}${label.slice(1)} link supplied (not checked)`,
          summary: `A ${label} URL is supplied. Whether it works was not checked.`,
          reasoning: "NEMO-JUDGE does not fetch arbitrary URLs from the server (SSRF protection), so availability needs a human check.",
          evidence: [{ id: nextId(), kind: "SUBMISSION_FIELD", url, description: `Submission ${label} URL.` }],
          action: `Open the ${label} link in a private window to confirm it works.`,
          humanReview: true,
        }
      : {
          status: "CONTRADICTED",
          title: `${label[0].toUpperCase()}${label.slice(1)} link is not a valid URL`,
          summary: `The supplied ${label} value is not an http(s) URL.`,
          reasoning: "URL parsing failed.",
          evidence: [{ id: nextId(), kind: "SUBMISSION_FIELD", snippet: url.slice(0, 200), description: `Submission ${label} URL.` }],
          action: `Replace it with the full https:// link.`,
        };
  }

  for (const criterion of profile.criteria) {
    if (criterion.verificationMethod === "AI_ASSISTED") continue;
    const applicable = criterion.applicableTracks.includes(submission.track);
    const result: CheckResult = applicable
      ? checks[criterion.id]?.() ?? {
          status: "NOT_VERIFIED",
          title: `${criterion.name}: no automated check`,
          summary: "This criterion has no deterministic check yet.",
          reasoning: "Requires human verification.",
          evidence: [],
          action: "Verify manually.",
          humanReview: true,
        }
      : {
          status: "NOT_APPLICABLE",
          title: `${criterion.name}: not applicable to this track`,
          summary: "This criterion does not apply to the selected track.",
          reasoning: "Track applicability from the requirement profile.",
          evidence: [],
          action: "None.",
        };

    allEvidence.push(...result.evidence);
    findings.push({
      id: `FND-${criterion.id}`,
      criterionId: criterion.id,
      title: result.title,
      status: result.status,
      severity: severityFor(result.status, criterion),
      summary: result.summary,
      reasoningSummary: result.reasoning,
      evidence: result.evidence,
      verificationMethod: criterion.verificationMethod,
      uncertainties: result.uncertainties,
      recommendedAction: result.action,
      requiresHumanReview: result.humanReview ?? false,
      humanReviewStatus: "PENDING",
    });
  }

  return { findings, evidence: allEvidence };
}

/** Aggregates findings into the summary counts. Unknown results never count as verified. */
export function aggregateStats(findings: AuditFinding[]): SubmissionStats {
  const applicable = findings.filter((f) => f.status !== "NOT_APPLICABLE");
  return {
    requirementsApplicable: applicable.length,
    requirementsVerified: applicable.filter((f) => f.status === "VERIFIED").length,
    needsAttention: applicable.filter((f) => f.status === "MISSING" || f.status === "CONTRADICTED" || f.status === "PARTIAL").length,
    unresolved: applicable.filter((f) => f.status === "NOT_VERIFIED").length,
  };
}
