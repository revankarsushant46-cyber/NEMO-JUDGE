import Link from "next/link";
import { Github } from "lucide-react";
import { NemoGlyph } from "@/components/NemoGlyph";
import { SignalField } from "@/components/SignalField";
import "./landing.css";
import { LandingPreview } from "@/components/LandingPreview";
import { ProfileArtwork, ReviewPath } from "@/components/TraceArtwork";
import { OrbitalCore } from "@/components/OrbitalCore";
import { LiquidHeader } from "@/components/LiquidHeader";

const REPO_URL = "https://github.com/revankarsushant46-cyber/NEMO-JUDGE";
const workflows = [
  { icon: "event" as const, title: "Hackathon judging", text: "Inspect the actual submission against event requirements before scoring.", profile: "Versioned event rubric" },
  { icon: "release" as const, title: "Open-source readiness", text: "Verify licensing, documentation, tests, CI and configuration before release.", profile: "Release readiness checklist" },
  { icon: "due" as const, title: "Technical due diligence", text: "Check whether advertised AI integrations are visible in the implementation.", profile: "Claim-versus-code profile" },
];
const steps = [
  ["Pin the source", "Add a public GitHub repository. Every audit is tied to the exact commit and ruleset."],
  ["Check the evidence", "Deterministic checks inspect code and documentation. Nemotron can add bounded, cited analysis."],
  ["Make the decision", "Examine excerpts, resolve missing evidence and record the human review. No automatic judge score."],
];

function EvidenceReceipt() {
  return (
    <div className="signal-plate" aria-label="Illustrative evidence receipt, not a live audit">
      <div className="signal-plate-bar"><span><NemoGlyph kind="due" size={18}/> Evidence trace</span><span className="plate-illustrative">Illustrative</span></div>
      <div className="signal-trace">
        <div className="signal-trace-step"><span className="trace-node"><NemoGlyph kind="repo"/></span><span className="trace-label">Repository snapshot</span><strong>example / ledgerlens</strong><span className="trace-code"><NemoGlyph kind="snapshot" size={15}/> 0000000</span></div>
        <div className="signal-trace-step"><span className="trace-node"><NemoGlyph kind="rules"/></span><span className="trace-label">Requirement · REQ-05</span><strong>NVIDIA model integration</strong></div>
        <div className="signal-trace-step trace-source"><span className="trace-node"><NemoGlyph kind="source"/></span><span className="trace-label"><span>agent/llm.py</span> · line 8</span><pre><span>8</span> MODEL = <b>"nvidia/Nemotron..."</b></pre></div>
        <div className="signal-trace-step trace-result"><span className="trace-node"><NemoGlyph kind="verified"/></span><strong>Evidence found</strong><span className="trace-label">Static reference only · runtime not verified</span></div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="product-landing min-h-screen overflow-x-clip bg-page">
      <SignalField/>
      <LiquidHeader/>
      <main className="pt-16">
        <section className="landing-hero">
          <div className="hero-stage">
          <div className="hero-content">
            <h1>Every submission.<br/><span>Thoroughly examined.</span></h1>
            <div className="hero-intro">
              <p>Trace technical claims to repository evidence. Verify requirements, find missing deliverables, and make informed decisions without taking a README on faith.</p>
              <div className="hero-actions"><Link href="/login" className="hero-primary">Audit a repository</Link><Link href="/login" className="hero-secondary">Explore workspace</Link></div>
            </div>
          </div>
          <OrbitalCore/>
          </div>
          <div className="hero-facts"><span><NemoGlyph kind="verified" size={17}/> Open-source repository verification · MIT</span><span><NemoGlyph kind="snapshot" size={17}/> Commit-pinned</span><span><NemoGlyph kind="safety" size={17}/> No code execution</span><span><NemoGlyph kind="model" size={17}/> Nemotron assisted</span></div>
          <EvidenceReceipt/>
        </section>
        <section className="landing-preview-region" aria-labelledby="preview-title">
          <div className="landing-section-heading"><div><h2 id="preview-title">The evidence, not just the verdict.</h2><p>Explore an example report. Select a finding to inspect the cited source.</p></div><span className="preview-demo-label">Interactive example · fictional data</span></div>
          <LandingPreview/>
        </section>
        <section id="features" className="landing-content-section">
          <div className="landing-section-heading"><div><h2>One engine. Three ways to review.</h2><p>Choose the checklist that fits your purpose. The evidence standard stays the same.</p></div></div>
          <div className="workflow-list">
            {workflows.map(({icon,title,text,profile},index)=><div key={title} className="workflow-row"><div className="workflow-icon"><NemoGlyph kind={icon} size={32}/></div><ProfileArtwork index={index}/><div><h3>{title}</h3><p>{text}</p></div><span>{profile}</span></div>)}
          </div>
        </section>
        <section id="how-it-works" className="landing-content-section landing-method">
          <div className="landing-section-heading"><div><h2>How it works</h2><p>From a repository URL to a reviewable evidence trail.</p></div><ReviewPath/></div>
          <ol className="method-steps">
            {steps.map(([title,text],i)=><li key={title}><span className="method-number">0{i+1}</span><div><h3>{title}</h3><p>{text}</p></div></li>)}
          </ol>
          <div className="method-boundary"><NemoGlyph kind="method" size={24}/><div><strong>Reproducibility is planned, not fabricated.</strong><p>Install, build and test commands are detected, but untrusted code is never executed on the application host. Unrun checks stay unverified.</p></div></div>
        </section>
        <section className="landing-final">
          <div className="final-watermark" aria-hidden="true"/>
          <div><h2>Inspect the code. Keep the decision human.</h2><p>Deterministic checks work without a key. Connect Nebius Token Factory for optional NVIDIA Nemotron analysis.</p></div>
          <div className="hero-actions"><Link href="/login" className="hero-primary">Start an audit</Link><a href={REPO_URL} rel="noopener noreferrer" target="_blank" className="hero-secondary"><Github size={18}/> View source</a></div>
        </section>
      </main>
      <footer className="landing-footer"><span><strong>NEMO-JUDGE</strong> · <a href={REPO_URL+"/blob/main/LICENSE"} rel="noopener noreferrer" target="_blank">MIT licensed</a></span><span className="inline-flex flex-wrap items-center gap-4"><Link href="/support">Support</Link><Link href="/privacy">Privacy Policy</Link><a href="mailto:nemocustomcare@gmail.com">nemocustomcare@gmail.com</a></span><a href={REPO_URL} rel="noopener noreferrer" target="_blank">GitHub</a></footer>
    </div>
  );
}
