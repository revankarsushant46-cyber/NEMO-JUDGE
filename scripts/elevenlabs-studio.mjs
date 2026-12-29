#!/usr/bin/env node
// NEMO-JUDGE ElevenLabs Audio Studio CLI (zero dependencies, Node 19+).
// Reads ELEVENLABS_API_KEY strictly from environment or local .env.local (never prints it).
//
// Commands:
//   node scripts/elevenlabs-studio.mjs quota
//   node scripts/elevenlabs-studio.mjs voices
//   node scripts/elevenlabs-studio.mjs scripts           # Generate all demo voiceovers in scripts/audio-scripts/
//   node scripts/elevenlabs-studio.mjs sfx               # Generate UI sound effects into public/audio/sfx/
//   node scripts/elevenlabs-studio.mjs file <path>       # Turn any .txt/.md file into chunked MP3s (burn remaining credits usefully!)
//   node scripts/elevenlabs-studio.mjs briefing <id>     # Generate an executive audio briefing for a submission from data/store.json

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "audio-output");
const SFX_DIR = path.join(ROOT, "public", "audio", "sfx");
const SCRIPTS_DIR = path.join(ROOT, "scripts", "audio-scripts");

// Default high-clarity narrator voice ("Rachel" / override via ELEVENLABS_VOICE_ID).
const DEFAULT_VOICE_ID = process.env.ELEVENLABS_VOICE_ID?.trim() || "21m00Tcm4TlvDq8ikWAM";
const DEFAULT_MODEL_ID = process.env.ELEVENLABS_MODEL_ID?.trim() || "eleven_multilingual_v2";
const CHUNK_LIMIT = 4500;

function loadEnvLocal() {
  const envPath = path.join(ROOT, ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnvLocal();

const API_KEY = process.env.ELEVENLABS_API_KEY?.trim();
if (!API_KEY || /^your_|placeholder/i.test(API_KEY)) {
  console.error("ELEVENLABS_API_KEY is missing. Add it to .env.local (never commit it) and re-run.");
  process.exit(1);
}

async function elFetch(endpoint, opts = {}) {
  const res = await fetch(`https://api.elevenlabs.io${endpoint}`, {
    ...opts,
    headers: {
      "xi-api-key": API_KEY,
      ...(opts.headers || {}),
    },
  });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    throw new Error(`ElevenLabs HTTP ${res.status}: ${body}`);
  }
  return res;
}

function chunkText(text, maxLen = CHUNK_LIMIT) {
  const clean = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const paragraphs = clean.split(/\n\n+/);
  const chunks = [];
  let current = "";
  for (const p of paragraphs) {
    if (current && current.length + p.length + 2 > maxLen) {
      chunks.push(current.trim());
      current = "";
    }
    if (p.length <= maxLen) {
      current += (current ? "\n\n" : "") + p;
    } else {
      // Split oversized paragraph on sentence boundaries
      for (const s of p.split(/(?<=[.!?])\s+/)) {
        if (current && current.length + s.length + 1 > maxLen) {
          chunks.push(current.trim());
          current = "";
        }
        current += (current ? " " : "") + s;
      }
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

async function synthesizeToFile(text, outPath, voiceId = DEFAULT_VOICE_ID) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const res = await elFetch(`/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({
      text,
      model_id: DEFAULT_MODEL_ID,
      voice_settings: { stability: 0.48, similarity_boost: 0.78, style: 0.15, use_speaker_boost: true },
    }),
  });
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outPath, buf);
  console.log(`Saved ${path.relative(ROOT, outPath)} (${(buf.length / 1024).toFixed(1)} KB, ${text.length} chars)`);
}

async function generateSfx(prompt, durationSeconds, outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const res = await elFetch("/v1/sound-generation", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text: prompt, duration_seconds: durationSeconds, prompt_influence: 0.45 }),
  });
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outPath, buf);
  console.log(`Saved SFX ${path.relative(ROOT, outPath)} (${(buf.length / 1024).toFixed(1)} KB)`);
}

function buildBriefingText(sub) {
  const stats = sub.stats || {};
  const missing = (sub.latestFindings || []).filter((f) => f.status === "MISSING" || f.status === "CONTRADICTED");
  const lastAi = sub.auditRuns?.[0]?.ai;
  const parts = [
    `Executive audit briefing for ${sub.name}.`,
    `Repository: ${sub.owner} slash ${sub.repo}. License: ${sub.licenseSpdx || "not detected"}.`,
    stats.requirementsApplicable
      ? `${stats.requirementsVerified} of ${stats.requirementsApplicable} applicable requirements are verified, with ${stats.needsAttention} needing attention and ${stats.unresolved} unresolved.`
      : "This repository has not been fully audited yet.",
    sub.isLate ? "Warning: this submission was flagged as late against the hosting deadline." : "",
    missing.length
      ? `Items needing attention: ${missing.slice(0, 5).map((m) => m.title).join(". ")}.`
      : "No missing or contradicted requirements were flagged.",
    lastAi?.overallAssessment ? `AI-assisted advisory summary: ${lastAi.overallAssessment}` : "",
    lastAi?.judgeQuestions?.length ? `Suggested question for the team: ${lastAi.judgeQuestions[0]}` : "",
    "All AI conclusions remain advisory. Human judges make the final decision.",
  ];
  return parts.filter(Boolean).join(" ");
}

async function main() {
  const [cmd, arg] = process.argv.slice(2);

  if (!cmd || cmd === "quota") {
    const data = await (await elFetch("/v1/user/subscription")).json();
    const used = data.character_count ?? 0;
    const limit = data.character_limit ?? 0;
    console.log(JSON.stringify({
      tier: data.tier,
      used,
      limit,
      remaining: Math.max(0, limit - used),
      resetsUnix: data.next_character_count_reset_unix,
    }, null, 2));
    return;
  }

  if (cmd === "voices") {
    const data = await (await elFetch("/v1/voices")).json();
    for (const v of (data.voices || []).slice(0, 20)) {
      console.log(`${v.voice_id}  ${v.name} (${v.category || "custom"})`);
    }
    return;
  }

  if (cmd === "scripts") {
    if (!fs.existsSync(SCRIPTS_DIR)) throw new Error("scripts/audio-scripts directory not found.");
    const files = fs.readdirSync(SCRIPTS_DIR).filter((f) => /\.(txt|md)$/i.test(f)).sort();
    for (const file of files) {
      const text = fs.readFileSync(path.join(SCRIPTS_DIR, file), "utf8").trim();
      const base = file.replace(/\.(txt|md)$/i, "");
      const chunks = chunkText(text);
      for (let i = 0; i < chunks.length; i++) {
        const suffix = chunks.length > 1 ? `-part${i + 1}` : "";
        await synthesizeToFile(chunks[i], path.join(OUT_DIR, "demos", `${base}${suffix}.mp3`));
      }
    }
    return;
  }

  if (cmd === "sfx") {
    const cues = [
      ["audit-complete.mp3", "Clean futuristic soft glass chime confirming a completed scan, minimal UI notification sound", 1.2],
      ["check-verified.mp3", "Subtle crisp bright marimba ping for a passed verification check, modern software UI", 0.8],
      ["warning-alert.mp3", "Gentle warm low synth double-tap warning notification, calm professional developer UI", 1.0],
      ["pin-generated.mp3", "Short crisp mechanical vault click followed by a soft digital lock chime", 1.1],
      ["paperpal-ready.mp3", "Friendly upbeat crisp bell chime with subtle paper rustle for print order ready alert", 1.5],
      ["vibrawisk-sonar.mp3", "Subtle deep underwater hydrophone sonar pulse echoing gently, biomimetic sensor demo", 2.4],
    ];
    for (const [name, prompt, dur] of cues) {
      await generateSfx(prompt, dur, path.join(SFX_DIR, name));
    }
    return;
  }

  if (cmd === "file") {
    if (!arg || !fs.existsSync(arg)) throw new Error("Provide a valid .txt or .md path.");
    const raw = fs.readFileSync(arg, "utf8");
    const stripped = raw
      .replace(/```[\s\S]*?```/g, " [code snippet omitted] ")
      .replace(/[#*_>`~]/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    const base = path.basename(arg, path.extname(arg)).replace(/[^a-z0-9-_]/gi, "-");
    const chunks = chunkText(stripped);
    console.log(`Converting ${arg}: ${stripped.length} chars across ${chunks.length} chunk(s).`);
    for (let i = 0; i < chunks.length; i++) {
      const part = String(i + 1).padStart(2, "0");
      await synthesizeToFile(chunks[i], path.join(OUT_DIR, "audiobooks", `${base}-part${part}.mp3`));
    }
    return;
  }

  if (cmd === "briefing") {
    const storePath = path.join(ROOT, "data", "store.json");
    if (!fs.existsSync(storePath)) throw new Error("data/store.json not found.");
    const db = JSON.parse(fs.readFileSync(storePath, "utf8"));
    const sub = arg ? db.submissions.find((s) => s.id === arg) : db.submissions[0];
    if (!sub) throw new Error(`Submission "${arg}" not found.`);
    const script = buildBriefingText(sub);
    await synthesizeToFile(script, path.join(OUT_DIR, "briefings", `${sub.id}.mp3`));
    return;
  }

  throw new Error(`Unknown command: ${cmd}. Use quota | voices | scripts | sfx | file <path> | briefing [id].`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
