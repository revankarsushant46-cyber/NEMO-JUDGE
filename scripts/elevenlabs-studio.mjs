#!/usr/bin/env node
// NEMO-JUDGE ElevenLabs Audio Studio CLI (zero dependencies, Node 19+).
// Reads ELEVENLABS_API_KEY from env, .env.local, OR prompts with masked input right in your terminal.
// Built-in safety reserve (default: 20,000 credits) so your music budget stays untouched!
//
// Commands:
//   node scripts/elevenlabs-studio.mjs quota
//   node scripts/elevenlabs-studio.mjs voices
//   node scripts/elevenlabs-studio.mjs all-80k           # Full studio run (scripts + sfx + briefings + 10-part library) keeping 20k reserved
//   node scripts/elevenlabs-studio.mjs showcase          # Runs scripts + sfx + briefing while keeping 20k credits reserved
//   node scripts/elevenlabs-studio.mjs library           # 10-part deep-dive audio library in scripts/audio-library/
//   node scripts/elevenlabs-studio.mjs scripts           # All 5 demo voiceovers in scripts/audio-scripts/
//   node scripts/elevenlabs-studio.mjs sfx               # 8 UI sound effects -> public/audio/sfx/
//   node scripts/elevenlabs-studio.mjs briefing [id]     # Spoken audit briefing from data/store.json
//   node scripts/elevenlabs-studio.mjs file <path>       # Convert a .txt/.md file into chunked MP3s
//   node scripts/elevenlabs-studio.mjs pack <folder>     # Convert all .txt/.md files in a folder (respects 20k reserve)
//
// Optional flag: --reserve=20000  (override protected reserve credits)

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "audio-output");
const SFX_DIR = path.join(ROOT, "public", "audio", "sfx");
const SCRIPTS_DIR = path.join(ROOT, "scripts", "audio-scripts");
const LIBRARY_DIR = path.join(ROOT, "scripts", "audio-library");

const DEFAULT_VOICE_ID = process.env.ELEVENLABS_VOICE_ID?.trim() || "21m00Tcm4TlvDq8ikWAM";
const DEFAULT_MODEL_ID = process.env.ELEVENLABS_MODEL_ID?.trim() || "eleven_multilingual_v2";
const CHUNK_LIMIT = 4500;

const rawArgs = process.argv.slice(2);
const reserveFlag = rawArgs.find((a) => a.startsWith("--reserve="));
const RESERVE_CREDITS = Math.max(
  0,
  Number(reserveFlag ? reserveFlag.split("=")[1] : process.env.ELEVENLABS_RESERVE_CREDITS || 20_000) || 20_000
);
const positionalArgs = rawArgs.filter((a) => !a.startsWith("--"));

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

function promptHidden(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error("ELEVENLABS_API_KEY is not set and terminal is non-interactive."));
      return;
    }
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    process.stdout.write(question);
    let value = "";
    const onData = (charBuf) => {
      const ch = charBuf.toString("utf8");
      if (ch === "\n" || ch === "\r" || ch === "\u0004") {
        process.stdin.removeListener("data", onData);
        if (process.stdin.isTTY) process.stdin.setRawMode(false);
        process.stdout.write("\n");
        rl.close();
        resolve(value.trim());
      } else if (ch === "\u0003") {
        process.stdout.write("\n");
        process.exit(130);
      } else if (ch === "\u007f" || ch === "\b") {
        if (value.length > 0) value = value.slice(0, -1);
      } else {
        value += ch;
      }
    };
    if (process.stdin.isTTY) process.stdin.setRawMode(true);
    process.stdin.on("data", onData);
  });
}

loadEnvLocal();

let API_KEY = process.env.ELEVENLABS_API_KEY?.trim() || "";
if (/^your_|placeholder/i.test(API_KEY)) API_KEY = "";

async function ensureApiKey() {
  if (API_KEY) return API_KEY;
  const entered = await promptHidden("Paste your ElevenLabs API key (input hidden, not saved to disk): ");
  if (!entered || entered.length < 10) {
    throw new Error("No valid ElevenLabs API key entered.");
  }
  API_KEY = entered;
  return API_KEY;
}

async function elFetch(endpoint, opts = {}) {
  await ensureApiKey();
  const res = await fetch(`https://api.elevenlabs.io${endpoint}`, {
    ...opts,
    headers: {
      "xi-api-key": API_KEY,
      ...(opts.headers || {}),
    },
  });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300).replaceAll(API_KEY, "[REDACTED]");
    throw new Error(`ElevenLabs HTTP ${res.status}: ${body}`);
  }
  return res;
}

async function getQuota() {
  const data = await (await elFetch("/v1/user/subscription")).json();
  const used = data.character_count ?? 0;
  const limit = data.character_limit ?? 0;
  const remaining = Math.max(0, limit - used);
  return {
    tier: data.tier,
    used,
    limit,
    remaining,
    spendable: Math.max(0, remaining - RESERVE_CREDITS),
    reserveProtected: RESERVE_CREDITS,
    resetsUnix: data.next_character_count_reset_unix,
  };
}

let trackedSpendable = null;

async function assertBudget(estimatedCredits, label) {
  if (trackedSpendable === null) {
    const q = await getQuota();
    trackedSpendable = q.spendable;
    console.log(`Quota: ${q.remaining.toLocaleString()} left | Reserve protected for music: ${RESERVE_CREDITS.toLocaleString()} | Spendable now: ${q.spendable.toLocaleString()}`);
  }
  if (estimatedCredits > trackedSpendable) {
    console.log(`STOPPED before "${label}": needs ~${estimatedCredits.toLocaleString()} credits, only ${trackedSpendable.toLocaleString()} spendable above your ${RESERVE_CREDITS.toLocaleString()} music reserve.`);
    return false;
  }
  trackedSpendable -= estimatedCredits;
  return true;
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

function stripMarkdown(raw) {
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*_>`~]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();
}

async function synthesizeToFile(text, outPath, voiceId = DEFAULT_VOICE_ID) {
  const ok = await assertBudget(text.length, path.basename(outPath));
  if (!ok) return false;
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
  return true;
}

async function generateSfx(prompt, durationSeconds, outPath) {
  // Conservative estimate (~40 credits per second of generated SFX)
  const est = Math.ceil(durationSeconds * 45);
  const ok = await assertBudget(est, path.basename(outPath));
  if (!ok) return false;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const res = await elFetch("/v1/sound-generation", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text: prompt, duration_seconds: durationSeconds, prompt_influence: 0.45 }),
  });
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outPath, buf);
  console.log(`Saved SFX ${path.relative(ROOT, outPath)} (${(buf.length / 1024).toFixed(1)} KB)`);
  return true;
}

function buildBriefingText(sub) {
  const stats = sub.stats || {};
  const missing = (sub.latestFindings || []).filter((f) => f.status === "MISSING" || f.status === "CONTRADICTED");
  const lastAi = sub.auditRuns?.[0]?.ai;
  return [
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
  ]
    .filter(Boolean)
    .join(" ");
}

async function runScripts() {
  if (!fs.existsSync(SCRIPTS_DIR)) throw new Error("scripts/audio-scripts directory not found.");
  const files = fs.readdirSync(SCRIPTS_DIR).filter((f) => /\.(txt|md)$/i.test(f)).sort();
  for (const file of files) {
    const text = fs.readFileSync(path.join(SCRIPTS_DIR, file), "utf8").trim();
    const base = file.replace(/\.(txt|md)$/i, "");
    const chunks = chunkText(text);
    for (let i = 0; i < chunks.length; i++) {
      const suffix = chunks.length > 1 ? `-part${i + 1}` : "";
      const cont = await synthesizeToFile(chunks[i], path.join(OUT_DIR, "demos", `${base}${suffix}.mp3`));
      if (!cont) return false;
    }
  }
  return true;
}

async function runSfx() {
  const cues = [
    ["audit-complete.mp3", "Clean futuristic soft glass chime confirming a completed scan, minimal UI notification sound", 1.2],
    ["check-verified.mp3", "Subtle crisp bright marimba ping for a passed verification check, modern software UI", 0.8],
    ["warning-alert.mp3", "Gentle warm low synth double-tap warning notification, calm professional developer UI", 1.0],
    ["pin-generated.mp3", "Short crisp mechanical vault click followed by a soft digital lock chime", 1.1],
    ["paperpal-ready.mp3", "Friendly upbeat crisp bell chime with subtle paper rustle for print order ready alert", 1.5],
    ["vibrawisk-sonar.mp3", "Subtle deep underwater hydrophone sonar pulse echoing gently, biomimetic sensor demo", 2.4],
    ["export-ready.mp3", "Soft satisfying crystalline confirmation chime for downloading a completed report", 1.0],
    ["error-blocked.mp3", "Short muted low woodblock double-thud signaling a blocked action, subtle professional UI", 0.9],
  ];
  for (const [name, prompt, dur] of cues) {
    const cont = await generateSfx(prompt, dur, path.join(SFX_DIR, name));
    if (!cont) return false;
  }
  return true;
}

async function runLibrary() {
  if (!fs.existsSync(LIBRARY_DIR)) throw new Error("scripts/audio-library directory not found.");
  const files = fs.readdirSync(LIBRARY_DIR).filter((f) => /\.(txt|md)$/i.test(f)).sort();
  for (const file of files) {
    const cleaned = stripMarkdown(fs.readFileSync(path.join(LIBRARY_DIR, file), "utf8"));
    if (cleaned.length < 20) continue;
    const base = path.basename(file, path.extname(file)).replace(/[^a-z0-9-_]/gi, "-");
    const chunks = chunkText(cleaned);
    for (let i = 0; i < chunks.length; i++) {
      const part = chunks.length > 1 ? `-part${String(i + 1).padStart(2, "0")}` : "";
      const cont = await synthesizeToFile(chunks[i], path.join(OUT_DIR, "library", `${base}${part}.mp3`));
      if (!cont) {
        console.log("Music reserve reached cleanly — stopping before touching reserved credits.");
        return false;
      }
    }
  }
  return true;
}

async function runBriefings(targetId) {
  const storePath = path.join(ROOT, "data", "store.json");
  if (!fs.existsSync(storePath)) {
    console.log("Skipping briefings (data/store.json not found locally).");
    return true;
  }
  const db = JSON.parse(fs.readFileSync(storePath, "utf8"));
  const subs = targetId ? db.submissions.filter((s) => s.id === targetId) : db.submissions;
  if (!subs.length) throw new Error(`Submission "${targetId}" not found.`);
  for (const sub of subs) {
    const cont = await synthesizeToFile(buildBriefingText(sub), path.join(OUT_DIR, "briefings", `${sub.id}.mp3`));
    if (!cont) return false;
  }
  return true;
}

async function main() {
  const [cmd = "quota", arg] = positionalArgs;
  await ensureApiKey();

  if (cmd === "quota") {
    console.log(JSON.stringify(await getQuota(), null, 2));
    return;
  }

  if (cmd === "voices") {
    const data = await (await elFetch("/v1/voices")).json();
    for (const v of (data.voices || []).slice(0, 25)) {
      console.log(`${v.voice_id}  ${v.name} (${v.category || "custom"})`);
    }
    return;
  }

  if (cmd === "all-80k") {
    console.log(`Running full 80k ElevenLabs Studio bundle (protecting ${RESERVE_CREDITS.toLocaleString()} credits for music)...`);
    const okScripts = await runScripts();
    const okSfx = okScripts ? await runSfx() : false;
    const okBriefings = okSfx ? await runBriefings() : false;
    if (okBriefings) await runLibrary();
    const after = await getQuota();
    console.log("DONE -> Final Quota:", JSON.stringify(after, null, 2));
    return;
  }

  if (cmd === "showcase") {
    console.log(`Running full audio showcase (keeping ${RESERVE_CREDITS.toLocaleString()} credits reserved for music)...`);
    await runScripts();
    await runSfx();
    await runBriefings();
    const after = await getQuota();
    console.log("DONE -> Final Quota:", JSON.stringify(after, null, 2));
    return;
  }

  if (cmd === "library") {
    await runLibrary();
    const after = await getQuota();
    console.log("Remaining:", after.remaining.toLocaleString(), "| Music reserve protected:", RESERVE_CREDITS.toLocaleString());
    return;
  }

  if (cmd === "scripts") {
    await runScripts();
    return;
  }

  if (cmd === "sfx") {
    await runSfx();
    return;
  }

  if (cmd === "briefing") {
    await runBriefings(arg);
    return;
  }

  if (cmd === "file") {
    if (!arg || !fs.existsSync(arg)) throw new Error("Provide a valid .txt or .md path.");
    const cleaned = stripMarkdown(fs.readFileSync(arg, "utf8"));
    const base = path.basename(arg, path.extname(arg)).replace(/[^a-z0-9-_]/gi, "-");
    const chunks = chunkText(cleaned);
    console.log(`Converting ${arg}: ${cleaned.length} chars across ${chunks.length} chunk(s).`);
    for (let i = 0; i < chunks.length; i++) {
      const part = String(i + 1).padStart(2, "0");
      if (!(await synthesizeToFile(chunks[i], path.join(OUT_DIR, "audiobooks", `${base}-part${part}.mp3`)))) break;
    }
    const after = await getQuota();
    console.log("Remaining:", after.remaining.toLocaleString(), "| Music reserve protected:", RESERVE_CREDITS.toLocaleString());
    return;
  }

  if (cmd === "pack") {
    if (!arg || !fs.existsSync(arg)) throw new Error("Provide a valid folder containing .txt/.md files.");
    const files = fs
      .readdirSync(arg)
      .filter((f) => /\.(txt|md)$/i.test(f))
      .sort();
    for (const file of files) {
      const full = path.join(arg, file);
      const cleaned = stripMarkdown(fs.readFileSync(full, "utf8"));
      if (cleaned.length < 20) continue;
      const base = path.basename(file, path.extname(file)).replace(/[^a-z0-9-_]/gi, "-");
      const chunks = chunkText(cleaned);
      for (let i = 0; i < chunks.length; i++) {
        const suffix = chunks.length > 1 ? `-part${String(i + 1).padStart(2, "0")}` : "";
        const ok = await synthesizeToFile(chunks[i], path.join(OUT_DIR, "audiobooks", `${base}${suffix}.mp3`));
        if (!ok) {
          console.log("Music reserve reached cleanly.");
          return;
        }
      }
    }
    const after = await getQuota();
    console.log("DONE -> Remaining:", after.remaining.toLocaleString(), "| Music reserve protected:", RESERVE_CREDITS.toLocaleString());
    return;
  }

  throw new Error(`Unknown command: ${cmd}. Use quota | voices | all-80k | showcase | library | scripts | sfx | briefing [id] | file <path> | pack <folder>.`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
