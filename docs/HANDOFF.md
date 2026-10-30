# NEMO-JUDGE: handoff for submission

**Deadline: Fri 30 Oct 2026, 10:00 AM PT = 17:00 UTC = 22:30 IST.**
**Aim to submit by 21:00 IST.** Don't leave it to the last minute: Devpost gets slow near deadlines.

---

## Part 1: What changed (summary for you)

The project was rebuilt so that everything it shows is real and traceable. Highlights:

**Honesty fixes (the most important part)**
- Removed every fabricated result: fake build logs ("28 tests passed, 87.4% coverage"), fake AI findings, fake GitHub data and hardcoded numbers.
- If the AI key is missing or the provider fails, the app says so ("AI analysis unavailable") instead of inventing results.
- The Reproducibility Lab detects install, build and test commands but **never runs repository code**. It shows "Not run · policy" because no isolated sandbox exists yet.
- The one sample record is clearly labelled **Demo data** and cannot be audited or reviewed.

**Real functionality**
- **Audits** read a public GitHub repo at an exact commit (or any branch or commit you type) and run 15 checks. Every result links to the file and line it came from.
- **NVIDIA Nemotron on Nebius Token Factory**: endpoint `https://api.tokenfactory.nebius.com/v1`, model `nvidia/Nemotron-3_5-Lightning`. It compares README claims with the code. Its answers are validated, and any finding that cites evidence it was never given is thrown out. Every call records the model, response ID, tokens and latency in the "AI analysis provenance" box.
- **Evaluation Workbench**: judges accept, reject (with a reason), request evidence or flag findings, and score the 4 official criteria (equal weights). An unscored criterion shows "not assessed", never 0. Every action goes into the history with before and after values.
- **Extras**: comparison with the previous audit, AI-suggested questions for judges, demo and video link checks (protected against server-side request forgery, SSRF), Markdown **Export report**, and per-IP rate limits so the public demo can't be abused.
- **Broader scope**: a second checklist, "Open-source release readiness", in addition to the hackathon checklist. You pick it when adding a repo.

**Quality**
- A new dark graphite + lime design system across every page (glass panels, lime accent, violet for AI-assisted results), plus a real evidence-breakdown chart on Overview.
- 39 automated tests pass. The type-check and production build pass.
- README rewritten, with an honest "Known limitations" table.

**Not built (listed as a roadmap in the README, on purpose):** login and roles, a Postgres database, a real build sandbox, private repos.

**Key files:** `README.md`, `docs/DEVPOST.md` (text to paste into Devpost), `docs/MASTER_PLAN.md` (full plan and status).

---

## Part 2: Steps to follow

### Step 0: Put the code on GitHub
The owner sends you a **zip file** of the project. It should not contain `node_modules`, `.next`, `data` or `.env.local`; if any of those are inside, delete them.

1. Unzip it into a folder named `nemo-judge`.
2. If there is a file (not a folder) named `.git` inside, delete it. It points to the owner's computer and won't work on yours. Hidden files may need "Show hidden items" turned on in File Explorer.
3. On github.com, create a **new public repo**, e.g. `nemo-judge`. Do **not** add a README, licence or .gitignore; the project already has them.
4. Open a terminal in the `nemo-judge` folder and run these one at a time. After `git add -A`, run `git status` and make sure `.env.local` is **not** listed; it must never be pushed.
   ```bash
   git init
   ```
   ```bash
   git add -A
   ```
   ```bash
   git commit -m "NEMO-JUDGE submission"
   ```
   ```bash
   git branch -M main
   ```
   ```bash
   git remote add origin https://github.com/<your-username>/nemo-judge.git
   ```
   ```bash
   git push -u origin main
   ```
5. Check on github.com that the files are there, including `LICENSE` and `README.md`, and that the repo is **Public**.

### Step 1: Run it locally (about 10 min)
Needs Node.js 20 or newer. Work in the `nemo-judge` folder from Step 0.

1. Install dependencies inside the project folder:
   ```bash
   npx pnpm@9 install
   ```
   If the install hangs on Windows, cancel it and run `npx pnpm@9 install --ignore-scripts`.
2. Create a file named `.env.local` in the project folder with:
   ```
   NEBIUS_API_KEY=<your Nebius Token Factory key>
   GITHUB_TOKEN=<a GitHub token, no scopes needed>
   ```
   - To get a Nebius key, sign in at https://tokenfactory.nebius.com and create an API key.
   - To get a GitHub token, go to github.com → Settings → Developer settings → Personal access tokens → Fine-grained. Give it public repo read access only.
   - **Never commit this file.** It is already in `.gitignore`.
3. Start the app:
   ```bash
   npx pnpm@9 dev
   ```
   If that hangs, run `node node_modules/next/dist/bin/next dev` instead. Then open http://localhost:3000.

### Step 2: Check that the AI really works (most important, 5 min)
1. Open **Settings**, then click **Test connection**. It must say "Connected" and show a response ID.
2. If it fails with a model error, find the exact model ID in the Token Factory model catalogue (look for an `nvidia/...Nemotron...` model). Add `NEMOTRON_MODEL=<that id>` to `.env.local` and restart.
3. Go to **Submissions → Add repository**, paste the project's own GitHub URL, pick track **Coding & Agentic Engineering**, then open it and click **Run audit**.
4. Check the **"AI analysis provenance"** box. It must say **"Live call recorded"**, with tokens and a response ID.

If anything shows an error, copy the error text and send it to the owner. Don't try to work around it.

### Step 3: Click through every page (10 min)
Open Overview, Submissions, the submission page (try every tab and open a finding), Evaluation Workbench (save a score), Reproducibility Lab, Requirements & Rubrics, and Settings. Also check the site on a phone-width window. Report any error.

### Step 4: Deploy on Vercel (20 min)
1. Go to https://vercel.com, sign in with GitHub, choose **Add New → Project**, and import the repo.
2. Under **Environment Variables**, add:
   - `NEBIUS_API_KEY` (required)
   - `GITHUB_TOKEN` (strongly recommended: without it, GitHub allows only 60 requests per hour for every user of the site)
3. Click **Deploy**. Then open the live URL and repeat Step 2 on it.
4. Note: on Vercel the data resets when the server sleeps. That's fine. Run a fresh audit right before recording, and judges can run their own.
5. Make sure the Nebius key has enough credit to stay working until **15 Dec 2026**, when judging ends.

### Step 5: Prepare the demo audits (15 min)
On the live site, add and audit:
- The project's own repo (it audits itself, which is a memorable demo moment).
- 2–3 public repos of other projects from this hackathon. Find them in the Devpost project gallery and pick ones with interesting findings.
- One repo using the **"Open-source release readiness"** checklist.

When describing other teams' projects, be neutral and don't mock anyone.

### Step 6: Record the video (≤ 3 minutes, about 45 min)
Use OBS, Loom or any screen recorder, then upload to YouTube as **Public** or **Unlisted**.

| Time | Show | Say (roughly) |
|---|---|---|
| 0:00 | Landing page | "Judges get minutes per project and can't verify README claims. NEMO-JUDGE checks them against the code." |
| 0:20 | Add repo → Run audit, with the progress steps visible | "It reads the repo at an exact commit and runs the requirement checks." |
| 0:50 | Open a finding, e.g. the NVIDIA model check | "Every result links to the file and line. Missing evidence is shown honestly, never as a pass." |
| 1:20 | "AI analysis provenance" box | "NVIDIA Nemotron on Nebius Token Factory compares claims with code. Here's the real response ID and tokens. Anything citing evidence it wasn't given is discarded." |
| 1:50 | Evaluation Workbench: accept or reject a finding, score the rubric, show History | "Humans decide. Every decision is recorded. Unscored means 'not assessed', not zero." |
| 2:20 | Reproducibility tab, then Export report | "We never fake a build: no sandbox means 'not run'. Reports export as Markdown." |
| 2:35 | Add a repo with "Open-source release readiness" | "Same engine, different checklist: open-source readiness and due diligence." |
| 2:50 | Landing page | "AI assists, humans decide." |

### Step 7: Submit on Devpost (20 min)
1. Open the hackathon page on Devpost, then **Enter a submission** or **Edit**.
2. Copy the text from `docs/DEVPOST.md` into the matching fields: Inspiration, What it does, How we built it, Challenges, Accomplishments, What we learned, What's next.
3. Fill in the rest:
   - **Track:** Coding & Agentic Engineering
   - **Built with:** NVIDIA Nemotron, Nebius Token Factory, Next.js, TypeScript, Tailwind CSS, Zod, Vitest
   - **Repository URL:** the GitHub repo
   - **Demo / try-it URL:** the Vercel URL
   - **Video URL:** the YouTube link
4. Fill in the **feedback** field with the "Feedback for Nebius & NVIDIA" section of `docs/DEVPOST.md`, rewritten in your own words with anything you actually hit. This counts towards the $100 "Most Valuable Feedback" award.
5. Upload 2–3 screenshots: the submission page, an open finding with evidence, and the Workbench.
6. Click **Submit** and make sure the status shows as submitted.

### Step 8: Final check (10 min, before 21:00 IST)
In a **private or incognito window**, check that:
- The GitHub repo is public, and `LICENSE` (MIT) and the README show on the front page.
- The Vercel URL loads and **Test connection** works.
- The video plays and is public or unlisted, not private.
- Devpost shows the project as submitted.

---

## If something goes wrong
- **A build or runtime error:** send the exact error text to the owner, who can get it fixed in the code.
- **"GitHub API rate limit":** set `GITHUB_TOKEN` (Step 1 or Step 4).
- **"AI analysis unavailable":** the `NEBIUS_API_KEY` is missing or wrong.
- **"AI analysis failed: HTTP 404/400":** the model ID is wrong. Set `NEMOTRON_MODEL` (Step 2).
- **"Too many requests":** the built-in rate limit (10 audits per hour per IP). Wait, or use another network.
