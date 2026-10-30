# NEMO-JUDGE — Master Plan (revised 30 Oct 2026, 15:45 IST)

**Deadline: 30 Oct 2026, 17:00 UTC = 22:30 IST. Target: submitted by 21:00 IST.**

Split of work:
- **Claude:** code and file changes only. No browser use. Tests run in small batches, at the end.
- **You:** everything you can do yourself: running the app, keys, GitHub, deploy, video and Devpost.

Item numbers are permanent. New items are appended as #38+.

---

## A. Done (commit `7b531d7`)

| # | Item |
|---|---|
| 1 | Dependencies installed; `next build` passes |
| 3 | Reproducibility runner no longer fabricates output: it detects the plan and reports `BLOCKED_BY_POLICY`, and never executes code |
| 4 | Nemotron fallback no longer invents findings: the AI shows as *unavailable* or *failed* with a reason |
| 5 | Endpoint `api.tokenfactory.nebius.com/v1`, model `nvidia/Nemotron-3_5-Lightning`, Test connection route |
| 6 | Evidence-reference validation (invented evidence IDs and unknown criteria are discarded and shown as discarded) |
| 7 | Provenance recorded: model, response ID, tokens, latency, evidence sent |
| 8, 9 | Hardcoded values removed; the demo record is labelled and cannot be audited or reviewed |
| 10, 11, 12 | New status model; profile rebuilt from the public rules (4 official tracks); `.env.example` cleaned |
| 13, 14 | Real GitHub snapshot pinned to a full SHA; deterministic checks with file:line evidence |
| 15, 16, 17 | Real progress stages; limits and HTTP 409 on duplicate runs; evidence delimiting; no HTML rendering of repository content |
| 18, 19 | Review API with an audit trail; rubric of the 4 official criteria where *not assessed* ≠ 0 |
| 20–23 | Light-theme design system; all pages rebuilt; landing page |
| 25, 26 | Vitest on real modules: 20 unit + 10 integration tests passing |
| 28 | README rewritten with an honest status table |
| 29 (code part) | JSON store writes to the temp dir on Vercel |

## B. Remaining for Claude (code only, small batches)

| # | Item | Size |
|---|---|---|
| 38 | Apply any fixes you report from #40–#42 (paste the error text) | small, on demand |
| 39 | Final pass: run `tsc` + `vitest` + `next build` once after any fix | small |

Nothing else is required in code to submit.

## C. Remaining for you (in order)

| # | Step | Time |
|---|---|---|
| 40 | Create `.env.local` with `NEBIUS_API_KEY=…`, run `npx pnpm@9 dev`, then Settings → **Test connection**. If the model is rejected, set `NEMOTRON_MODEL` to an ID from Nebius's model list | 10 min |
| 41 | Add your own repo URL in the app and click **Run audit**. Check that the "AI analysis provenance" box shows *Live call recorded* | 5 min |
| 42 | Click through each page and report any error to Claude (#38) | 10 min |
| 43 | Create a public GitHub repo and push: `git remote add origin <url>` then `git push -u origin claude/review-items-9e46af:main` | 10 min |
| 44 | Deploy on Vercel by importing the repo; set `NEBIUS_API_KEY` (and optionally `GITHUB_TOKEN`) | 20 min |
| 45 | Record the ≤3 min video (script below) | 45 min |
| 46 | Devpost: track *Coding & Agentic Engineering*, repo, Vercel URL, video, description (from the README), sponsor feedback | 20 min |
| 47 | Final check in a private window: repo public, LICENSE present, demo URL loads, video public. **Submit by 21:00 IST** | 10 min |

### Video script (#45)
1. **0:00** The problem: judges can't verify README claims at scale.
2. **0:20** Add your repo → Run audit, showing the real progress stages.
3. **0:50** Open the NVIDIA model finding to show its file:line evidence and the recommended fix.
4. **1:20** The "AI analysis provenance" box: Nebius endpoint, model, response ID, tokens.
5. **1:50** Workbench: accept or reject a finding, score the rubric, then show the history entry.
6. **2:20** The Reproducibility tab: "Not run · policy", where nothing is faked.
7. **2:40** Close: AI assists, humans decide.

### Sponsor feedback ideas (#46)
- The old `api.studio.nebius.ai` base URL still appears in third-party docs.
- Model IDs differ between catalogue headings and API IDs (for example `Nemotron-3_5-Lightning`).

## D. Deferred: list as roadmap only (already in the README)

| # | Item |
|---|---|
| 33 | Postgres + auth/roles + row-level security |
| 34 | Isolated runner (Firecracker or gVisor) |
| 35 | GitHub OAuth for private repos |
| 36 | Multi-submission comparison: a basic version exists in the Workbench |
| 37 | Playwright end-to-end tests |

## Notes
- On this machine pnpm lifecycle scripts can hang (an interactive `cmd`). If they do, use `--ignore-scripts`, or run tools directly, for example `node node_modules/next/dist/bin/next build`.
- The Vercel JSON store resets on cold starts, so run your self-audit right before recording.

## E. Added after the revision (code, done)

| # | Item |
|---|---|
| 48 | AI-suggested questions for judges (`judge_questions`), shown in the provenance box |
| 49 | Each audit run records status changes compared with the previous run (History tab) |
| 50 | "Request evidence" review action (a note is required) |
| 51 | Audit a specific branch or commit SHA (input next to Run audit; validated) |
| 52 | Demo and video link checks with an SSRF guard (`src/lib/url-probe.ts`) |
| 53 | Export report as Markdown (`/api/submissions/[id]/report`) |
| 54 | Devpost text and sponsor feedback draft (`docs/DEVPOST.md`) |
| 55 | Per-IP rate limits on audits, submission creation and connection tests (`src/lib/rate-limit.ts`) |
| 56 | Broader positioning: second profile "Open-source release readiness", profile selector on new submissions, Requirements page profile switcher, landing/README/Devpost wording |

Tests: 39 passing (28 unit, 11 integration).
