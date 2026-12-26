import { describe, expect, it } from "vitest";
import { csvCell } from "@/lib/report";
import { GET as getHealth } from "@/app/api/health/route";

describe("CSV export & health endpoints", () => {
  it("neutralizes spreadsheet formula injection in CSV cells", () => {
    expect(csvCell("=CMD|'/C calc'!A0")).toBe("\"'=CMD|'/C calc'!A0\"");
    expect(csvCell("+1+1")).toBe("\"'+1+1\"");
    expect(csvCell("-2+3")).toBe("\"'-2+3\"");
    expect(csvCell("@SUM(A1:A2)")).toBe("\"'@SUM(A1:A2)\"");
    expect(csvCell('hello "world"')).toBe('"hello ""world"""');
    expect(csvCell(null)).toBe('""');
  });

  it("returns healthy readiness payload without exposing secrets", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toMatchObject({ ok: true, service: "nemo-judge", status: "healthy" });
    expect(typeof data.uptimeSeconds).toBe("number");
    expect(data.storage).toBeDefined();
    expect(["postgres", "json-file"]).toContain(data.storage.mode);
    expect(data.apiKey).toBeUndefined();
    expect(data.NEBIUS_API_KEY).toBeUndefined();
    expect(data.GITHUB_TOKEN).toBeUndefined();
    expect(data.DATABASE_URL).toBeUndefined();
  });
});
