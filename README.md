# NEMO-JUDGE

**Every submission. Thoroughly examined.**

NEMO-JUDGE verifies the technical claims in a code repository against a checklist, with file-and-line evidence for every conclusion. Its flagship use is hackathon judging, and the same engine checks open-source release readiness and AI-integration claims for technical due diligence. It links every conclusion to file-and-line evidence, uses **NVIDIA Nemotron on Nebius Token Factory** to compare a project's claims with its code, and leaves every decision to human judges.

Built for the **Nebius x NVIDIA Global AI Hackathon 2026** (track: Coding & Agentic Engineering). Licensed MIT.

---

## The problem

Hackathon judges have minutes per project. READMEs claim features, model integrations and passing tests that nobody has time to check. As a result, scores reward polished descriptions more than verified work, and participants find out about missing deliverables (no licence, no video, no run instructions) only when it is too late.

## Who it is for

- **Hackathon organizers and judges:** check every submission against the event rules before judging (flagship profile: Nebius x NVIDIA 2026).
- **Participants:** find missing deliverables before the deadline.
- **Open-source maintainers:** check release readiness (licence, docs, env template, tests, CI) with the *Open-source release readiness* profile.
- **Reviewers doing technical due diligence:** check whether a repository really implements the AI integrations its README claims.

Requirement profiles are versioned configuration (`src/lib/profiles.ts`), so new checklists reuse the same engine.

## What it does

| | |
|---|---|
| **Submission readiness checks** | Checks a public GitHub repository (default branch, or any branch or commit SHA) against a versioned requirement profile (licence, README setup sections, env template, NVIDIA model and Nebius usage, demo and video links, tests, CI). Each result is *Verified*, *Partial*, *Missing*, *Contradicted*, *Not verified* or *Not applicable*, with a concrete fix. |
| **Claim-versus-evidence analysis** | Nemotron receives only the evidence the app collected, delimited and labelled with its source. It must cite evidence IDs; any finding that cites evidence it was not given is discarded and shown as discarded. |
| **Evaluation workbench** | Judges accept, reject (with a reason), request more evidence or flag each finding, see AI-suggested questions for the team, score a rubric that mirrors the event's four equally weighted criteria, and write private notes. Every change is recorded with before and after values. |
| **Reproducibility lab** | Detects the project type and its install, build and test commands. Because no isolated runner exists yet, nothing is executed and the status says *Not run · policy*. Logs and test results are never invented. |

### Principles we enforce in code
- **Unknown is not passed.** Anything that could not be established is `NOT_VERIFIED` and never counts towards the verified total (`aggregateStats`).
- **AI never overrides deterministic results.** The model may only answer AI-assisted criteria (`REQ-14`, `REQ-15`). Answers about any other criterion are rejected.
- **Missing evidence ≠ missing capability.** For example: "Nemotron mentioned in the README, not found in 62 scanned source files" is reported as *Missing* with that caveat attached, not as *Contradicted*.
- **No score from missing data.** A rubric criterion without judge points is *not assessed*, never zero. A total is shown only when every criterion is assessed.
- **Demo data is labelled.** One fictional sample submission carries a *Demo data* badge and cannot be audited or reviewed.

## Architecture

```
GitHub REST API ──► fetchRepoSnapshot()          pinned to a full commit SHA; size and file limits
                         │
                         ▼
               runDeterministicChecks()           licence, README, env, model/Nebius refs (file:line), tests, CI…
                         │  evidence records EVD-001…
                         ▼
               runNemotronAnalysis()              Nebius Token Factory, OpenAI-compatible /chat/completions
                         │  Zod schema → validateAiOutput() → reject unknown evidence/criteria
                         ▼
               merge + aggregateStats()           AI limited to AI-assisted criteria
                         │
                         ▼
               planReproducibility()              detect commands; BLOCKED_BY_POLICY (never executes)
                         │
                         ▼
      JSON store  ◄──  human review API  ◄──  Evaluation Workbench (accept / reject / score / notes)
```

| Path | Responsibility |
|---|---|
| `src/lib/github.ts` | URL validation, repository snapshot at an exact commit, typed errors (not found, rate limit, too large) |
| `src/lib/checks.ts` | Deterministic checks, evidence excerpts with line numbers, status aggregation |
| `src/lib/nebius-nemotron.ts` | Provider config, evidence packing, prompt, schema validation, evidence-reference validation, provenance |
| `src/lib/audit-engine.ts` | Bounded workflow with real progress stages and duplicate-run protection |
| `src/lib/scoring.ts` | Deterministic weighted rubric score |
| `src/lib/reproducibility-runner.ts` | Project detection and execution plan, plus the execution policy |
| `src/lib/profiles.ts` | Versioned requirement profile, rubric and the labelled demo record |
| `src/app/api/**` | REST endpoints with Zod-validated input |
| `src/app/(app)/**` | Overview, Submissions, Submission detail, Evaluation Workbench, Reproducibility Lab, Requirements & Rubrics, Settings |

**Stack:** Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS, Lucide, Zod, Vitest.

## How NVIDIA Nemotron and Nebius are used

- **Endpoint:** `https://api.tokenfactory.nebius.com/v1/chat/completions` (Nebius Token Factory, OpenAI-compatible).
- **Model:** `nvidia/Nemotron-3_5-Lightning` by default. Override it with `NEMOTRON_MODEL`, using any ID returned by `GET /v1/models`.
- **Per-audit limits:** at most 2 calls (one retry if the response is invalid), a 60 s timeout, 6,000 output tokens and about 28k characters of evidence.
- **Provenance:** every run stores the model, endpoint, prompt version, provider response ID, real token usage, latency, the evidence IDs sent and any discarded findings. All of this appears on the submission page under *AI analysis provenance*. Settings → *Test connection* makes a live call and shows the response ID.

## Getting started

Requires Node.js 20+ and pnpm (or run `npx pnpm@9 …`).

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Copy the environment template and set `NEBIUS_API_KEY`. Optionally set `GITHUB_TOKEN` too:
   ```bash
   cp .env.example .env.local
   ```
3. Start the development server and open http://localhost:3000:
   ```bash
   pnpm dev
   ```

The app runs without any keys. Deterministic checks work against public repositories, and AI analysis shows as *unavailable*. Without `GITHUB_TOKEN`, GitHub allows 60 API requests per hour, and an audit uses about 3 API requests plus raw file downloads.

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `NEBIUS_API_KEY` | For AI analysis | Nebius Token Factory key (server-side only) |
| `NEBIUS_BASE_URL` | No | Defaults to `https://api.tokenfactory.nebius.com/v1` |
| `NEMOTRON_MODEL` | No | Defaults to `nvidia/Nemotron-3_5-Lightning` |
| `GITHUB_TOKEN` | No | Raises the GitHub rate limit. Public data only |
| `NEMO_DATA_DIR` | No | Where the JSON store lives (default `./data`; the OS temp dir on Vercel) |

## Tests

```bash
pnpm test
```

`tests/unit.test.ts` covers URL validation, file selection limits, licence detection, README analysis, the NVIDIA model pattern, every deterministic check, status aggregation, rubric scoring, JSON extraction, schema and evidence-reference validation, prompt-delimiter neutralisation and reproducibility planning.

`tests/integration.test.ts` calls the real API route handlers against a temporary store, with **mocked** GitHub and Nebius responses. It covers creating a submission, duplicate and invalid input, auditing with no key, a provider error and invented evidence, provenance recording, demo-data protection, and review decisions with audit-trail values. The mocks are test fixtures, not evidence of a live integration.

## Security notes

- API keys stay on the server. `/api/ai/status` reports only whether a key is configured.
- Repository content is treated as untrusted data. It reaches the model inside `<evidence>` blocks, with closing tags neutralised and an instruction to ignore embedded instructions. In the UI it renders as plain text, never as HTML.
- The server fetches `api.github.com`, `raw.githubusercontent.com` and the configured Nebius endpoint. Demo and video links are checked through `src/lib/url-probe.ts`: http(s) on default ports only, every hostname and redirect must resolve to public addresses, an 8 s timeout, and the body is never read.
- Limits: 300 MB repository size, 60 source files, 100 KB per file, 1.5 MB in total, 15 s per GitHub request, and one concurrent audit per submission (HTTP 409).
- Per-IP rate limits (in memory, per instance): 10 audits, 20 new submissions and 10 connection tests per hour.
- Repository code is **never executed**. See *Known limitations*.

## Known limitations (honest status)

| Area | Status |
|---|---|
| Deterministic checks on public GitHub repositories | ✅ Working |
| Nemotron analysis on Nebius Token Factory | 🔑 Working when `NEBIUS_API_KEY` is set |
| Human review, rubric scoring, audit trail | ✅ Working |
| Reproducibility | 🚧 Detection and plan only. No isolated runner (Firecracker or gVisor with quotas and no network) yet, so builds are *not attempted* |
| Authentication and roles | 🚧 Not implemented. Single local workspace; reviewer names are self-declared and recorded as such |
| Database | 🚧 JSON file store (single instance). Planned migration to Postgres with row-level security |
| Private repositories | 🚧 Planned via GitHub OAuth with read-only scopes |
| Requirement-profile editor | 🚧 Profiles are versioned configuration in `src/lib/profiles.ts`. The UI is read-only |
| Demo and video URL reachability | ✅ Checked at audit time with an SSRF guard (public IPs only, default ports, redirects re-validated). DNS rebinding is not prevented. A human still confirms the demo works |

## Deployment

The app is a standard Next.js app (`pnpm build && pnpm start`). On Vercel, set `NEBIUS_API_KEY` (and optionally `GITHUB_TOKEN`) as environment variables. The JSON store then lives in the instance's temp directory and is **not durable** across cold starts, which is acceptable for a demo but not for production.

## License

[MIT](LICENSE)
