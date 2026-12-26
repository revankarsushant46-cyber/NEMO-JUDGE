// Storage backend inspector. Reports active mode safely without exposing credentials.

export interface StorageStatus {
  mode: "postgres" | "json-file";
  configuredUrl: boolean;
  dataDir: string;
  ephemeralWarning: boolean;
}

export function getStorageStatus(): StorageStatus {
  const hasPg = Boolean(process.env.DATABASE_URL?.trim() && !process.env.DATABASE_URL.includes("placeholder"));
  const dataDir = process.env.NEMO_DATA_DIR || (process.env.VERCEL ? "/tmp/nemo-judge" : "./data");
  return {
    mode: hasPg ? "postgres" : "json-file",
    configuredUrl: hasPg,
    dataDir: hasPg ? "managed-postgres" : dataDir,
    ephemeralWarning: Boolean(process.env.VERCEL && !hasPg),
  };
}
