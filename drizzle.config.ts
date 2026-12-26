import type { Config } from "drizzle-kit";

// Drizzle Kit does not auto-load .env.local. Use:
//   npx dotenv-cli -e .env.local -- pnpm run db:push
// or set $env:DATABASE_URL before running db:generate / db:push / db:studio.
export default {
  schema: "./src/db/schema.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
  strict: true,
  verbose: true,
} satisfies Config;
