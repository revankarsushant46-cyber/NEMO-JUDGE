import Link from "next/link";
import { Mail, ShieldCheck } from "lucide-react";
import { Wordmark } from "@/components/AppShell";

const SUPPORT_EMAIL = "nemocustomcare@gmail.com";
const SECTIONS = [
  { id: "overview", title: "1. Overview" },
  { id: "data-collected", title: "2. Information We Process" },
  { id: "account-linking", title: "3. Account-Linker Model" },
  { id: "ai-processing", title: "4. AI & Evidence Processing" },
  { id: "cookies", title: "5. Cookies & Local Storage" },
  { id: "security", title: "6. Security Safeguards" },
  { id: "retention", title: "7. Data Retention & Exports" },
  { id: "rights", title: "8. Your Rights & Contact" },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-page text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/80 backdrop-blur-xl">
        <div className="flex h-16 w-full items-center justify-between gap-4 px-5 sm:px-10">
          <Link href="/">
            <Wordmark />
          </Link>
          <nav className="flex items-center gap-4 text-[13px]" aria-label="Privacy navigation">
            <Link href="/support" className="text-muted transition-colors hover:text-ink">
              Support
            </Link>
            <Link href="/privacy" className="font-medium text-accent">
              Privacy
            </Link>
            <Link
              href="/login"
              className="rounded-lg bg-accent px-3.5 py-1.5 font-medium text-page transition-opacity hover:opacity-90"
            >
              Sign in
            </Link>
          </nav>
        </div>
      </header>

      <main className="w-full px-5 py-10 sm:px-10 sm:py-12">
        <div className="border-b border-line pb-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-[11.5px] font-medium text-accent">
            <ShieldCheck className="h-3.5 w-3.5" /> Privacy Policy
          </div>
          <h1 className="mt-4 text-[36px] font-semibold tracking-tight sm:text-[50px]">Privacy Policy</h1>
          <p className="mt-2 max-w-3xl text-[15px] text-muted">
            Effective Date: December 27, 2026 · Applies to the NEMO-JUDGE web platform and judging workflows operated at nemo-judge.vercel.app.
          </p>
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-line bg-surface p-4">
              <div className="label mb-3">On this page</div>
              <nav className="flex flex-col gap-1.5 text-[13px]" aria-label="Privacy sections">
                {SECTIONS.map((s) => (
                  <a key={s.id} href={`#${s.id}`} className="rounded-md px-2 py-1 text-muted transition-colors hover:bg-elevated hover:text-ink">
                    {s.title}
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          <article className="max-w-4xl space-y-8 text-[14.5px] leading-relaxed text-muted">
            <section id="overview" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-[22px] font-semibold text-ink">1. Overview</h2>
              <p>
                NEMO-JUDGE is an open-source, evidence-backed hackathon auditing and judging platform (MIT licensed). We are committed to minimizing data collection, keeping server credentials isolated, and being transparent about what information is processed during audits and evaluations.
              </p>
            </section>

            <section id="data-collected" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-[22px] font-semibold text-ink">2. Information We Process</h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li><strong className="text-ink">Public Repository Data:</strong> Repository URLs, metadata (license, branch, commit SHA, description), file trees, and bounded text excerpts fetched read-only via the GitHub REST API.</li>
                <li><strong className="text-ink">Submission &amp; Event Details:</strong> Project names, team names, tracks, optional demo/video URLs, submission timestamps (used to auto-flag late entries against the hosting site&apos;s deadline), and hackathon guidelines registered by organizers.</li>
                <li><strong className="text-ink">Linked Identifiers:</strong> Participant-supplied Gmail addresses or handles/URLs for GitHub, Devpost, DoraHacks, Devfolio, MLH, or Luma so organizers can match entries in exported result sheets.</li>
                <li><strong className="text-ink">Judge Review Records:</strong> Provisional AI suggestions, human rubric points, review statuses, judge notes, and audit trail actions.</li>
                <li><strong className="text-ink">Access Control Hashes:</strong> SHA-256 digests of Organizer Master Secrets and single-use Step-2 Judge PINs. Plaintext access secrets are never persisted.</li>
              </ul>
            </section>

            <section id="account-linking" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-[22px] font-semibold text-ink">3. Account-Linker Model</h2>
              <p>
                NEMO-JUDGE does <strong className="text-ink">not</strong> maintain standalone user accounts or store user passwords. When you link a GitHub username, we verify it live against GitHub&apos;s public API without requesting private scopes or OAuth tokens. Gmail addresses and third-party platform links (Devpost, DoraHacks, Devfolio, MLH, Luma) are voluntarily linked by the participant solely to identify submissions for the event organizer.
              </p>
            </section>

            <section id="ai-processing" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-[22px] font-semibold text-ink">4. AI &amp; Evidence Processing</h2>
              <p>
                Deterministic repository checks run without calling any LLM. When live AI analysis or &ldquo;Ask NEMO-JUDGE&rdquo; is invoked, bounded repository evidence excerpts (up to 28,000 characters, sanitized against prompt-boundary forging) are transmitted securely over HTTPS to the server-configured inference provider (NVIDIA Build API or Nebius Token Factory).
              </p>
              <p>
                AI outputs are strictly advisory, validated against a JSON schema, checked against supplied evidence IDs, and always marked for human review. NEMO-JUDGE never executes untrusted repository code on its application servers.
              </p>
            </section>

            <section id="cookies" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-[22px] font-semibold text-ink">5. Cookies &amp; Local Storage</h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li><strong className="text-ink">Session Cookies (`nemo_portal` / `nemo_session`):</strong> Essential `HttpOnly`, `SameSite=Lax` HMAC-signed cookies (with `Secure` enabled over HTTPS) used solely to scope organizer/judge access to a hackathon session.</li>
                <li><strong className="text-ink">Browser Local Storage:</strong> Stores your convenience preferences locally on your device, including self-declared reviewer name and participant-linked handles. We do not use third-party advertising trackers or cross-site analytics cookies.</li>
              </ul>
            </section>

            <section id="security" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-[22px] font-semibold text-ink">6. Security Safeguards</h2>
              <p>
                We apply industry-standard safeguards including server-only API keys, automatic secret redaction (`nvapi-`, `sk-`, `gh_`, Bearer tokens, JWTs) on error messages, constant-time secret comparisons, atomic single-use Judge PIN invalidation, same-origin CSRF validation on mutating routes, per-IP and global daily AI rate limits, SSRF validation for URL probes, and CSV formula-injection escaping on spreadsheet exports.
              </p>
            </section>

            <section id="retention" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-[22px] font-semibold text-ink">7. Data Retention &amp; Exports</h2>
              <p>
                Deployments backed by PostgreSQL retain hackathon, submission, and audit data until removed by the organizer or upon deletion request. Single-instance serverless demo deployments without a configured `DATABASE_URL` store data temporarily in ephemeral runtime storage (`/tmp/nemo-judge`), which resets automatically on cold starts or redeployments.
              </p>
              <p>
                Organizers exporting collective results sheets (Excel CSV, JSON, or Markdown) are responsible for handling participant emails and judging records in accordance with their hackathon&apos;s own rules and applicable privacy laws.
              </p>
            </section>

            <section id="rights" className="scroll-mt-24 space-y-3">
              <h2 className="text-[22px] font-semibold text-ink">8. Your Rights &amp; Contact</h2>
              <p>
                Depending on your jurisdiction, you may request access to, correction of, or deletion of personal identifiers (such as a linked Gmail address) or submitted repository records processed by NEMO-JUDGE. We never sell personal data.
              </p>
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-accent/30 bg-surface p-5">
                <Mail className="h-5 w-5 text-accent" />
                <div>
                  <div className="text-[13px] font-semibold text-ink">Privacy &amp; Support Contact</div>
                  <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("[NEMO-JUDGE] Privacy Request")}`} className="font-mono text-[14px] text-accent hover:underline">
                    {SUPPORT_EMAIL}
                  </a>
                </div>
                <Link href="/support" className="ml-auto rounded-lg border border-line bg-elevated px-3 py-1.5 text-[12.5px] font-medium text-ink hover:border-accent/40">
                  Open Support Center
                </Link>
              </div>
            </section>
          </article>
        </div>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-5 py-6 text-[12.5px] text-faint sm:px-10">
        <span>NEMO-JUDGE · MIT Licensed</span>
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/" className="hover:text-ink">Home</Link>
          <Link href="/support" className="hover:text-ink">Customer Support</Link>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-accent hover:underline">{SUPPORT_EMAIL}</a>
        </div>
      </footer>
    </div>
  );
}
