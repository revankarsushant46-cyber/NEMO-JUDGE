// Lazy Neon Postgres + Drizzle ORM client.
// Safe to import during `next build` when DATABASE_URL is not yet configured.
// Plain lazy getter (no JS Proxy wrapper) for maximum compatibility with drivers & auth adapters.

import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export type NemoDb = NeonHttpDatabase<typeof schema>;

let _db: NemoDb | null = null;
let _url: string | null = null;

export function isPostgresConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && !url.includes("placeholder"));
}

export function getNeonDb(): NemoDb {
  const url = process.env.DATABASE_URL?.trim();
  if (!url || url.includes("placeholder")) {
    throw new Error("DATABASE_URL is not configured. Set it to your Neon/PostgreSQL connection string.");
  }
  if (!_db || _url !== url) {
    const sql = neon(url);
    _db = drizzle(sql, { schema });
    _url = url;
  }
  return _db;
}

export { schema };
