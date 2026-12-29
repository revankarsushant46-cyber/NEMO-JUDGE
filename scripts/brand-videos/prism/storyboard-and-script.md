# Prism — 75-Second Brand Showcase Video Kit

- **Format:** 16:9 (1920×1080) + 30s social teaser
- **Target length:** **01:15** (75s total)
- **Tone:** Crisp precision hardware-engineering keynote
- **Repo:** `Prism` (MIT, Atlassian Forge + Jira PCB design review)

## Generate Audio
```powershell
Set-Location "D:\Dev\NEMO-JUDGE-live"; node scripts/elevenlabs-studio.mjs brand-video prism
```

## Storyboard & SFX Cues
- **Scene 1 · Scattered Reviews (`00:00–00:13`)** — PDF markups, chat threads, DRC warnings flying across screen. SFX: `warning-alert.mp3`, `glitch-digital.mp3`.
- **Scene 2 · Reveal (`00:13–00:25`)** — Prism badge locks straight inside Jira issue view. SFX: `prism-pcb-lock.mp3`, `shimmer-reveal.mp3`.
- **Scene 3 · Native Workflow (`00:25–00:44`)** — Checklist review, schematic sign-off notes, trackable status right in Jira. SFX: `check-verified.mp3`, `tab-switch.mp3`.
- **Scene 4 · Audit Trail (`00:44–00:59`)** — Revision history & clear sign-off gate before fabrication release. SFX: `security-shield-on.mp3`.
- **Scene 5 · Outro (`00:59–01:15`)** — MIT open-source logo lockup + GitHub link. SFX: `impact-sub-drop.mp3`.
