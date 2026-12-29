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
//   node scripts/elevenlabs-studio.mjs sfx-extended      # 38 extended UI, video transition, repo & ambient SFX (~11k credits, protects 50k for music by default)
//   node scripts/elevenlabs-studio.mjs brand-video nemo-judge  # Full brand video narration + scene clips + custom /v1/music score
//   node scripts/elevenlabs-studio.mjs music-vault       # 12 full-length original instrumental tracks (~30 min total!)
//   node scripts/elevenlabs-studio.mjs burn-all          # All 4 remaining brand videos + 12-track Music Vault album (skips existing!)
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
const BRAND_DIR = path.join(ROOT, "scripts", "brand-videos");
const MUSIC_VAULT_PATH = path.join(ROOT, "scripts", "music-vault", "album.json");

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

async function generateSfx(prompt, durationSeconds, outPath, promptInfluence = 0.45) {
  // Conservative estimate (~45 credits per second of generated SFX)
  const est = Math.ceil(durationSeconds * 45);
  const ok = await assertBudget(est, path.basename(outPath));
  if (!ok) return false;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const res = await elFetch("/v1/sound-generation", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text: prompt, duration_seconds: durationSeconds, prompt_influence: promptInfluence }),
  });
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outPath, buf);
  console.log(`Saved SFX ${path.relative(ROOT, outPath)} (${(buf.length / 1024).toFixed(1)} KB, ${durationSeconds}s)`);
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

async function runSfxExtended() {
  const groups = [
    {
      dir: path.join(ROOT, "public", "audio", "sfx-kit", "ui"),
      influence: 0.5,
      cues: [
        ["click-soft.mp3", "Ultra-clean soft tactile minimal UI button micro-click, subtle modern web app sound", 0.5],
        ["toggle-on.mp3", "Crisp warm subtle upward synth snap indicating toggle switch turned on, clean SaaS UI", 0.6],
        ["toggle-off.mp3", "Soft muted downward snap indicating toggle switch turned off, minimal SaaS UI", 0.6],
        ["modal-open.mp3", "Airy gentle frosted glass swoosh opening a clean modern dialog panel", 0.8],
        ["modal-close.mp3", "Quiet smooth subtle air whoosh closing a dialog window, soft minimal UI", 0.7],
        ["copy-copied.mp3", "Short bright crisp digital blip confirming text copied to clipboard", 0.6],
        ["upload-start.mp3", "Soft clean rising harmonic shimmer signaling file upload started", 1.0],
        ["upload-complete.mp3", "Rounded warm two-tone glass chime confirming upload succeeded", 1.2],
        ["tab-switch.mp3", "Ultra-subtle crisp soft wooden tick switching navigation tabs in a minimal app", 0.5],
        ["notification-soft.mp3", "Calm pleasant two-note celesta notification chime, unobtrusive developer app UI", 1.1],
        ["delete-confirm.mp3", "Crisp dampened mechanical latch click followed by soft low fade, item removed", 0.9],
        ["level-up-rank.mp3", "Clean ascending glowing synth triad celebrating top leaderboard rank, tasteful modern UI", 1.8],
      ],
    },
    {
      dir: path.join(OUT_DIR, "sfx-pack", "video-transitions"),
      influence: 0.45,
      cues: [
        ["whoosh-fast.mp3", "Tight crisp cinematic air whoosh transition, clean dry studio sound", 1.0],
        ["whoosh-deep.mp3", "Smooth wide low-end cinematic whoosh sweeping left to right for scene change", 1.8],
        ["riser-tech-3s.mp3", "Clean futuristic subtle synth tension riser building smoothly to a soft cutoff", 3.0],
        ["riser-cinema-6s.mp3", "Wide warm analog atmospheric swell riser building cleanly over six seconds", 6.0],
        ["impact-sub-drop.mp3", "Deep tight controlled sub-bass logo reveal thump with clean short tail", 2.5],
        ["glitch-digital.mp3", "Sharp crisp cyber data stutter glitch transition, clean modern motion graphics", 1.2],
        ["shimmer-reveal.mp3", "Airy bright crystalline harmonic sparkle revealing a product title screen", 2.5],
        ["camera-shutter.mp3", "Crisp modern mirrorless camera shutter snap, dry studio quality", 0.7],
        ["typing-burst.mp3", "Clean tactile mechanical keyboard typing burst on linear switches, studio mic", 3.5],
        ["terminal-boot.mp3", "Subtle retro-modern sci-fi workstation power-up hum ending in a clean soft tone", 3.0],
      ],
    },
    {
      dir: path.join(OUT_DIR, "sfx-pack", "repo-themed"),
      influence: 0.45,
      cues: [
        ["nemo-judge-verdict.mp3", "Authoritative clean modern glass gavel resonance chord confirming final verdict", 2.2],
        ["paperpal-printer-finish.mp3", "Gentle smooth paper slide feed finishing with a cheerful crisp service bell ding", 2.8],
        ["prism-pcb-lock.mp3", "Precision electronic relay click locking into place with soft harmonic confirmation", 1.8],
        ["splatfield-warp-in.mp3", "Shimmering spatial 3D ethereal sweep expanding cleanly like particles rendering", 2.6],
        ["prefill-lab-pulse.mp3", "Smooth futuristic rhythmic GPU compute pulse swelling gently then fading clean", 2.5],
        ["security-shield-on.mp3", "Warm resonant futuristic harmonic seal chime signaling protection enabled", 2.0],
      ],
    },
    {
      dir: path.join(OUT_DIR, "ambient"),
      influence: 0.35,
      cues: [
        ["deep-space-drone.mp3", "Warm minimal dark sci-fi ambient pad drone, calm seamless background bed for coding or video", 20.0],
        ["rain-on-glass-night.mp3", "Gentle realistic soft rain falling steadily against a bedroom window glass at night, cozy calm", 22.0],
        ["cyber-server-room-soft.mp3", "Subtle calm low-frequency futuristic data center ventilation hum, gentle focus white noise", 18.0],
        ["analog-synth-bed-calm.mp3", "Soft glowing warm analog lo-fi synth pad chord sustaining peacefully, zero percussion", 20.0],
        ["ocean-underwater-ambient.mp3", "Peaceful deep underwater ocean hydrophone ambiance with gentle distant currents", 20.0],
        ["coffee-shop-murmur.mp3", "Cozy soft distant cafe room tone with gentle indistinguishable murmur and occasional quiet cup", 20.0],
        ["fireplace-warm-crackle.mp3", "Gentle cozy indoor wood fireplace softly crackling with warm steady embers", 20.0],
        ["forest-wind-subtle.mp3", "Calm evening breeze rustling gently through tall pine trees, peaceful natural atmosphere", 20.0],
        ["vinyl-crackle-warm.mp3", "Warm clean subtle analog vinyl record surface crackle and soft tape hiss texture loop", 18.0],
        ["thunder-distant-rain.mp3", "Soft distant rolling thunder echoing far away over calm steady gentle rainfall", 22.0],
      ],
    },
  ];
  let saved = 0;
  for (const group of groups) {
    for (const [name, prompt, dur] of group.cues) {
      const target = path.join(group.dir, name);
      if (fs.existsSync(target)) {
        console.log(`Skipping existing ${path.relative(ROOT, target)}`);
        continue;
      }
      const cont = await generateSfx(prompt, dur, target, group.influence);
      if (!cont) {
        console.log(`Music reserve reached cleanly after ${saved} new clip(s).`);
        return false;
      }
      saved++;
    }
  }
  console.log(`Extended SFX & ambient pack complete: ${saved} new clip(s) saved.`);
  return true;
}

async function generateMusic(prompt, lengthMs, outPath, forceInstrumental = true) {
  // Check live server quota before each track so reserve stays accurate even for long albums
  const live = await getQuota();
  const est = Math.ceil((lengthMs / 1000) * 15);
  if (live.remaining - est < RESERVE_CREDITS) {
    console.log(`STOPPED before "${path.basename(outPath)}": ${live.remaining.toLocaleString()} left, reserve ${RESERVE_CREDITS.toLocaleString()} protected.`);
    return false;
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const attempts = [
    { model_id: "music_v2_5", output_format: "mp3_48000_192" },
    { model_id: "music_v1", output_format: "mp3_44100_128" },
  ];
  let lastErr = null;
  for (const cfg of attempts) {
    try {
      const res = await elFetch("/v1/music", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({
          model_id: cfg.model_id,
          prompt,
          music_length_ms: lengthMs,
          force_instrumental: forceInstrumental,
          output_format: cfg.output_format,
        }),
      });
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(outPath, buf);
      console.log(`Saved MUSIC ${path.relative(ROOT, outPath)} (${(buf.length / 1024).toFixed(1)} KB, ${(lengthMs / 1000).toFixed(0)}s, ${cfg.model_id})`);
      return true;
    } catch (err) {
      lastErr = err;
      const msg = String(err.message || err);
      if (msg.includes("HTTP 401") || msg.includes("HTTP 403")) break;
    }
  }
  console.warn(`Could not generate ${path.basename(outPath)} via API (${lastErr?.message || "unknown error"}).`);
  console.warn(`Paste this prompt in ElevenLabs Music web UI (${(lengthMs / 1000).toFixed(0)}s, Instrumental):\n  "${prompt}"`);
  return true;
}

async function runBrandVideo(slug = "nemo-judge") {
  const dir = path.join(BRAND_DIR, slug);
  if (!fs.existsSync(dir)) throw new Error(`Brand video folder not found: scripts/brand-videos/${slug}`);
  const outRoot = path.join(OUT_DIR, "brand-videos", slug);
  const fullPath = path.join(dir, "narration-full.txt");
  const scenesPath = path.join(dir, "narration-scenes.json");
  const musicPath = path.join(dir, "music-prompts.json");

  if (fs.existsSync(fullPath)) {
    const text = fs.readFileSync(fullPath, "utf8").trim();
    if (!(await synthesizeToFile(text, path.join(outRoot, "00-narration-full.mp3")))) return false;
  }
  if (fs.existsSync(scenesPath)) {
    const data = JSON.parse(fs.readFileSync(scenesPath, "utf8"));
    for (const scene of data.scenes || []) {
      const target = path.join(outRoot, scene.file);
      if (fs.existsSync(target)) {
        console.log(`Skipping existing ${path.relative(ROOT, target)}`);
        continue;
      }
      if (!(await synthesizeToFile(scene.text, target))) return false;
    }
  }
  if (fs.existsSync(musicPath)) {
    const data = JSON.parse(fs.readFileSync(musicPath, "utf8"));
    for (const track of data.tracks || []) {
      const target = path.join(outRoot, "music", track.file);
      if (fs.existsSync(target)) {
        console.log(`Skipping existing ${path.relative(ROOT, target)}`);
        continue;
      }
      if (!(await generateMusic(track.prompt, track.lengthMs, target, track.forceInstrumental !== false))) return false;
    }
  }
  return true;
}

async function runMusicVault() {
  if (!fs.existsSync(MUSIC_VAULT_PATH)) throw new Error("scripts/music-vault/album.json not found.");
  const album = JSON.parse(fs.readFileSync(MUSIC_VAULT_PATH, "utf8"));
  const outRoot = path.join(OUT_DIR, "music-vault");
  for (const track of album.tracks || []) {
    const target = path.join(outRoot, track.folder, track.file);
    if (fs.existsSync(target)) {
      console.log(`Skipping existing ${path.relative(ROOT, target)}`);
      continue;
    }
    const ok = await generateMusic(track.prompt, track.lengthMs, target, true);
    if (!ok) return false;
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

  if (cmd === "sfx-extended") {
    // Protect at least 50,000 credits for ElevenLabs Music unless user explicitly passes --reserve=
    if (!reserveFlag) {
      const targetReserve = Math.max(RESERVE_CREDITS, 50_000);
      const q = await getQuota();
      trackedSpendable = Math.max(0, q.remaining - targetReserve);
      console.log(`Quota: ${q.remaining.toLocaleString()} left | Protected for music: ${targetReserve.toLocaleString()} | Spendable for extended SFX: ${trackedSpendable.toLocaleString()}`);
    }
    await runSfxExtended();
    const after = await getQuota();
    console.log("DONE -> Final Quota:", JSON.stringify(after, null, 2));
    return;
  }

  if (cmd === "brand-video") {
    const slug = arg || "nemo-judge";
    console.log(`Building brand video audio kit for "${slug}" (protecting ${RESERVE_CREDITS.toLocaleString()} credits)...`);
    await runBrandVideo(slug);
    const after = await getQuota();
    console.log("DONE -> Final Quota:", JSON.stringify(after, null, 2));
    return;
  }

  if (cmd === "music-vault") {
    console.log(`Generating 12-track Music Vault (~30 min original music, protecting ${RESERVE_CREDITS.toLocaleString()} credits)...`);
    await runMusicVault();
    const after = await getQuota();
    console.log("DONE -> Final Quota:", JSON.stringify(after, null, 2));
    return;
  }

  if (cmd === "burn-all") {
    console.log(`Running full studio pack: PaperPal + Prism + Splatfield + Prefill-lab brand videos + 12-track Music Vault (reserve: ${RESERVE_CREDITS.toLocaleString()})...`);
    for (const slug of ["paperpal", "prism", "splatfield", "prefill-lab"]) {
      const ok = await runBrandVideo(slug);
      if (!ok) break;
    }
    await runMusicVault();
    const after = await getQuota();
    console.log("DONE -> Final Quota:", JSON.stringify(after, null, 2));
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

  throw new Error(`Unknown command: ${cmd}. Use quota | voices | all-80k | showcase | library | scripts | sfx | sfx-extended | brand-video [slug] | music-vault | burn-all | briefing [id] | file <path> | pack <folder>.`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
