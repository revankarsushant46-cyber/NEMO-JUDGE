# Devpost submission draft (copy-paste)

**Project name:** NEMO-JUDGE
**Tagline:** Every submission. Thoroughly examined.
**Track:** Coding & Agentic Engineering
**Built with:** NVIDIA Nemotron (nvidia/Nemotron-3_5-Lightning), Nebius Token Factory, Next.js, TypeScript, Tailwind CSS, Zod, Vitest, GitHub REST API

---

## Inspiration
Hackathon judges get a few minutes per project. READMEs claim model integrations, passing tests and live demos that nobody has time to check, so polished descriptions can outscore verified work. Participants often find out about a missing licence, video or run instructions only after the deadline.

## What it does
NEMO-JUDGE is an **evidence layer for anyone who has to trust a README**: it verifies a repository's technical claims against a checklist and leaves the decision to a human. Hackathon judging is the flagship use case; the same engine ships with an *Open-source release readiness* profile, and fits technical due diligence for AI integrations.
- **Submission readiness:** it audits a public GitHub repository (at a pinned commit, or any branch or SHA) against a versioned requirement profile for this event. Each requirement is *Verified*, *Partial*, *Missing*, *Contradicted* or *Not verified*, with the exact file and line behind it and a concrete fix.
- **Claim vs. code:** NVIDIA Nemotron on Nebius Token Factory reads only the evidence we collected and points out where README claims are not backed by code. It must cite evidence IDs; anything citing evidence it wasn't given is discarded, and the discard is shown.
- **Judge workbench:** judges accept, reject (with a reason) or request evidence for each finding, see AI-suggested questions for the team, and score the four official criteria. An unscored criterion is "not assessed", never zero. Every decision goes into an audit trail with before and after values.
- **Reproducibility lab:** it detects install, build and test commands. Because no isolated runner exists yet, it says "not run" instead of faking a green build.
- **Export:** a Markdown audit report for participants and judges.

## How we built it
Next.js 15 (App Router) and TypeScript. Deterministic checks run on a repository snapshot from the GitHub API, pinned to a full commit SHA. Evidence is packed into delimited, provenance-labelled blocks and sent to `nvidia/Nemotron-3_5-Lightning` through Nebius Token Factory's OpenAI-compatible endpoint. Responses are validated with Zod, then checked against the evidence and criteria we actually supplied. Each run stores the model, endpoint, prompt version, response ID, token usage and latency, which judges can see in the UI. Demo and video links are checked with an SSRF guard. There are 37 tests on the real modules.

## Challenges we ran into
- Keeping the model honest: the model may only answer AI-assisted criteria, it can never override a deterministic result, and unknown is never counted as passed.
- Tightening detection so that, for example, `nvidia/tritonserver` Docker images don't count as "uses an NVIDIA model".
- Separating "missing evidence" from "missing capability" in every message.

## Accomplishments we're proud of
Every number in the UI comes from real data, with no fabricated logs, scores or AI output. NEMO-JUDGE can audit itself and honestly reports its own gaps.

## What we learned
Showing claims that don't match the code, with citations, is more useful to judges than a single quality score. And the strictness of the system around the model matters more than the model's raw output.

## What's next
More requirement profiles (grant reviews, take-home assignments, vendor AI due diligence) on the same engine; Postgres with authentication, roles and row-level security; a sandboxed runner (Firecracker or gVisor) to really reproduce builds; GitHub OAuth for private repositories; and organizer-editable requirement profiles.

---

## Feedback for Nebius & NVIDIA (for the "Most Valuable Feedback" award)
1. **Base URL drift:** many third-party guides and snippets still use `https://api.studio.nebius.ai/v1`, while the current endpoint is `https://api.tokenfactory.nebius.com/v1`. A redirect, or a clear deprecation notice on the old host, would save builders time.
2. **Model ID discoverability:** display names (for example "Nemotron 3.5 Lightning") differ from API IDs (`nvidia/Nemotron-3_5-Lightning`, with an underscore). Showing the exact copyable ID next to each catalogue entry, and giving clear errors for near-miss IDs, would help.
3. **Structured output:** documenting which Nemotron models on Token Factory support `response_format: json_object` (and how reasoning traces are returned) would make validated agent pipelines easier to build.
4. **Hackathon tooling:** a public sample repository per track showing the minimum compliant integration would cut setup time and reduce invalid submissions.

> Edit these to reflect what *you* actually hit. Specific, first-hand feedback scores best.
