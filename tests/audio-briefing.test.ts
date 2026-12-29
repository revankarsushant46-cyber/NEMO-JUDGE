import { describe, expect, it } from "vitest";
import { buildExecutiveBriefingScript } from "@/lib/audio-briefing";
import { createDemoSubmissions } from "@/lib/profiles";

describe("ElevenLabs executive audio briefing script builder", () => {
  it("builds a bounded, advisory-labelled spoken briefing with late warning when applicable", () => {
    const sub = { ...createDemoSubmissions()[0], isLate: true };
    const script = buildExecutiveBriefingScript(sub);
    expect(script).toContain(sub.name);
    expect(script).toContain("flagged as late");
    expect(script).toContain("Human judges make the final decision");
    expect(script.length).toBeLessThanOrEqual(2200);
  });
});
