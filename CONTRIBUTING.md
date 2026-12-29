# Contributing to NEMO-JUDGE

Thanks for helping improve **NEMO-JUDGE**! Every pull request should preserve our core evidence invariants:

1. **Unknown is never `VERIFIED`** — missing evidence stays `NOT_VERIFIED`.
2. **Unassessed is never `0`** — rubric scores stay `null` until a human records them.
3. **AI never overrides deterministic checks** — Nemotron outputs are always advisory (`requiresHumanReview: true`) and schema/citation validated.
4. **Zero untrusted code execution** — never execute participant code on the application host.
5. **No secrets in Git** — keep API keys and `DATABASE_URL` in `.env.local` or host env vars only.

## Local Setup

```bash
pnpm install
cp .env.example .env.local
# Optional: set NVIDIA_API_KEY (or NEBIUS_API_KEY) and DATABASE_URL
pnpm dev
```

Without `DATABASE_URL`, local development and tests automatically use the isolated JSON store (`./data/store.json`). With `DATABASE_URL` pointing to Neon/PostgreSQL, tables and seed records initialize automatically.

## Verification Checklist (Required Before PR)

```bash
pnpm run typecheck
pnpm test
pnpm run build
```

All tests—including the 14-case golden evaluation scorecard (`tests/eval.test.ts`), security edge-case suite (`tests/security-edge.test.ts`), and Postgres migration checks (`tests/db-postgres.test.ts`)—must pass.

## Database Changes

Whenever you add a SQL migration under `db/migrations/*.sql`, update `db/schema.sql` to match. CI's `db-schema` job verifies table parity on PostgreSQL 16.

## Pull Request Flow

1. Branch from `main` (e.g. `feat/...`, `fix/...`, `docs/...`).
2. Keep changes focused and include tests for new logic or bug fixes.
3. Fill out the PR template and ensure `verify`, `db-schema`, and `CodeQL` pass.

Need help? Reach out at `nemocustomcare@gmail.com` or open a GitHub issue.
