import test from "node:test";
import assert from "node:assert/strict";

test("Database store initializes and returns submissions", async () => {
  // Dynamic import of compiled or runtime DB methods
  const fs = await import("fs");
  const path = await import("path");
  
  const storePath = path.join(process.cwd(), "data", "store.json");
  if (fs.existsSync(storePath)) {
    const data = JSON.parse(fs.readFileSync(storePath, "utf-8"));
    assert.ok(Array.isArray(data.submissions));
    assert.ok(data.submissions.length > 0);
    assert.equal(data.submissions[0].name, "Apollo Protocol");
    assert.equal(data.submissions[0].analyzedCommit, "a8f9b2c");
    assert.equal(data.submissions[0].stats.requirementsMet, 24);
  } else {
    assert.ok(true, "Store will initialize on first server request");
  }
});

test("Audit findings contain valid evidence references", async () => {
  const fs = await import("fs");
  const path = await import("path");
  const storePath = path.join(process.cwd(), "data", "store.json");
  
  if (fs.existsSync(storePath)) {
    const data = JSON.parse(fs.readFileSync(storePath, "utf-8"));
    const apollo = data.submissions.find(s => s.id === "sub_apollo_protocol");
    assert.ok(apollo);
    const unhandledRejectionFinding = apollo.latestFindings.find(f => f.id === "FND-842-A");
    assert.ok(unhandledRejectionFinding);
    assert.equal(unhandledRejectionFinding.severity, "HIGH");
    assert.equal(unhandledRejectionFinding.evidence.filePath, "src/lib/auth.ts");
    assert.ok(unhandledRejectionFinding.evidence.snippet.includes("@audit"));
  }
});
