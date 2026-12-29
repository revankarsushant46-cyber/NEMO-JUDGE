# Security Policy

## Supported Versions

Security fixes are applied to the latest commit on the `main` branch and deployed to [https://nemo-judge.vercel.app](https://nemo-judge.vercel.app).

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for suspected vulnerabilities, API key leaks, or authentication bypasses.

Report privately by emailing:

- **Email:** `nemocustomcare@gmail.com`
- **Subject:** `[NEMO-JUDGE Security] <brief summary>`

Include steps to reproduce, affected endpoint/file, and any proof-of-concept details. We aim to acknowledge reports within 48 hours and ship fixes promptly.

## Built-In Security Safeguards

- Server-only AI credentials (`NVIDIA_API_KEY` / `NEBIUS_API_KEY`) with automatic secret redaction on errors.
- SHA-256 hashing and constant-time comparison for Organizer Master Secrets and single-use Step-2 Judge PINs.
- Atomic conditional SQL updates to prevent single-use Judge PIN replay attacks under concurrency.
- Same-origin CSRF verification (`verifySameOrigin`) on mutating API routes.
- `HttpOnly`, `SameSite=Lax` HMAC-signed session cookies (`Secure` enforced over HTTPS).
- Per-IP rate limiting + global daily AI budget cap (`NEMO_MAX_AI_CALLS_PER_DAY`).
- Prompt-boundary sanitization (`sanitizeEvidenceText`) and strict evidence-ID verification on AI output.
- SSRF protections on URL probes and CSV formula-injection escaping on spreadsheet exports.
- Zero execution of untrusted repository code on the server.
