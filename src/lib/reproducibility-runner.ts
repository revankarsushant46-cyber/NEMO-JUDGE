// Reproducibility planning. Detects the project type and the commands that a
// runner would execute, then applies the execution policy. No isolated runner
// is configured in this deployment, so supported jobs are BLOCKED_BY_POLICY:
// repository code is never executed on the application host.

import { ReproducibilityJob } from "@/types";

export const EXECUTION_POLICY = {
  runnerConfigured: false,
  reason: "No isolated runner is configured. NEMO-JUDGE never executes untrusted repository code on the application host.",
};

export function planReproducibility(input: {
  submissionId: string;
  commitSha: string;
  files: string[];
  contents: Record<string, string>;
}): ReproducibilityJob {
  const { files, contents } = input;
  const base = {
    id: `job_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    submissionId: input.submissionId,
    commitSha: input.commitSha,
    logs: [],
    runner: null,
    createdAt: new Date().toISOString(),
  };

  if (files.includes("package.json")) {
    let scripts: Record<string, string> = {};
    try {
      scripts = JSON.parse(contents["package.json"] || "{}").scripts || {};
    } catch {
      return {
        ...base,
        projectType: "node",
        detectedFrom: ["package.json"],
        plan: [],
        status: "UNSUPPORTED",
        statusReason: "package.json could not be parsed.",
      };
    }
    const lock = files.find((f) => ["pnpm-lock.yaml", "yarn.lock", "package-lock.json", "bun.lockb"].includes(f));
    const install =
      lock === "pnpm-lock.yaml" ? "pnpm install --frozen-lockfile"
      : lock === "yarn.lock" ? "yarn install --frozen-lockfile"
      : lock === "bun.lockb" ? "bun install --frozen-lockfile"
      : lock === "package-lock.json" ? "npm ci"
      : "npm install";
    const pm = install.split(" ")[0];
    const plan: ReproducibilityJob["plan"] = [{ step: "install", command: install, source: lock || "package.json (no lockfile)" }];
    if (scripts.build) plan.push({ step: "build", command: `${pm} run build`, source: `package.json scripts.build: ${scripts.build}` });
    if (scripts.test && !/no test specified/.test(scripts.test)) {
      plan.push({ step: "test", command: `${pm} test`, source: `package.json scripts.test: ${scripts.test}` });
    }
    return {
      ...base,
      projectType: "node",
      detectedFrom: ["package.json", ...(lock ? [lock] : [])],
      plan,
      status: "BLOCKED_BY_POLICY",
      statusReason: EXECUTION_POLICY.reason,
    };
  }

  const pyManifest = files.find((f) => /^(pyproject\.toml|requirements\.txt|setup\.py)$/.test(f));
  if (pyManifest) {
    const install = pyManifest === "requirements.txt" ? "pip install -r requirements.txt" : "pip install .";
    const hasTests = files.some((f) => /(^|\/)(tests?\/|test_[^/]+\.py$)/.test(f));
    const plan: ReproducibilityJob["plan"] = [{ step: "install", command: install, source: pyManifest }];
    if (hasTests) plan.push({ step: "test", command: "python -m pytest", source: "test files detected" });
    return {
      ...base,
      projectType: "python",
      detectedFrom: [pyManifest],
      plan,
      status: "BLOCKED_BY_POLICY",
      statusReason: EXECUTION_POLICY.reason,
    };
  }

  return {
    ...base,
    projectType: "unknown",
    detectedFrom: [],
    plan: [],
    status: "UNSUPPORTED",
    statusReason: "Only Node.js (package.json) and Python (pyproject.toml / requirements.txt) projects are supported.",
  };
}
