# Prefill-lab — 75-Second Brand Showcase Video Kit

- **Format:** 16:9 (1920×1080) + 30s social teaser
- **Target length:** **01:15** (75s total)
- **Tone:** Sharp, analytical AI-infrastructure & systems engineering showcase
- **Repo:** `Prefill-lab` (Go LLM inference simulator)

## Generate Audio
```powershell
Set-Location "D:\Dev\NEMO-JUDGE-live"; node scripts/elevenlabs-studio.mjs brand-video prefill-lab
```

## Storyboard & SFX Cues
- **Scene 1 · Blind GPU Spend (`00:00–00:13`)** — Cloud GPU billing ticker climbing while latency graph spikes. SFX: `warning-alert.mp3`, `riser-tech-3s.mp3`.
- **Scene 2 · Reveal (`00:13–00:25`)** — Clean Prefill-lab terminal & timeline bars lock in. SFX: `prefill-lab-pulse.mp3`, `terminal-boot.mp3`.
- **Scene 3 · Prefill vs Decode (`00:25–00:43`)** — Animated comparison of chunked prefill, KV-cache pressure, and decode queues. SFX: `typing-burst.mp3`.
- **Scene 4 · Deterministic Policy Testing (`00:43–00:59`)** — Side-by-side latency/throughput curves run deterministically in Go. SFX: `check-verified.mp3`, `audit-complete.mp3`.
- **Scene 5 · Outro (`00:59–01:15`)** — Minimal systems-brand end card + GitHub link. SFX: `impact-sub-drop.mp3`.
