# Splatfield — 75-Second Brand Showcase Video Kit

- **Format:** 16:9 (1920×1080, 60fps — let motion shine!) + 30s visual reel
- **Target length:** **01:15** (75s total)
- **Tone:** Futuristic real-time graphics & performance showcase
- **Repo:** `Splatfield` (MIT, WebGL2 Gaussian splatting CI perf lab)

## Generate Audio
```powershell
Set-Location "D:\Dev\NEMO-JUDGE-live"; node scripts/elevenlabs-studio.mjs brand-video splatfield
```

## Storyboard & SFX Cues
- **Scene 1 · Slow Demos vs Real Perf (`00:00–00:13`)** — Flashy 3D render stutters on laptop view. SFX: `glitch-digital.mp3`, `whoosh-fast.mp3`.
- **Scene 2 · Reveal (`00:13–00:25`)** — Smooth camera orbit inside WebGL2 Gaussian splat scene. SFX: `splatfield-warp-in.mp3`, `shimmer-reveal.mp3`.
- **Scene 3 · Zero-Install Browser Power (`00:25–00:43`)** — Instant browser load, crisp FPS overlay, live shader/sort toggle. SFX: `toggle-on.mp3`.
- **Scene 4 · CI Benchmarking (`00:43–00:59`)** — Automated regression check comparing frame times & memory across commits. SFX: `audit-complete.mp3`, `check-verified.mp3`.
- **Scene 5 · Outro (`00:59–01:15`)** — Spatial fadeout into MIT logo lockup & GitHub link. SFX: `impact-sub-drop.mp3`.
