import Link from "next/link";
import {
  ArrowUpRight, Bot, CheckCircle2, Code2, FileSearch, FlaskConical, GitCommitHorizontal, Github, ListChecks, Scale, ShieldCheck,
} from "lucide-react";
import { LandingPreview } from "@/components/LandingPreview";
import { LiquidHeader } from "@/components/LiquidHeader";

const REPO_URL = "https://github.com/revankarsushant46-cyber/NEMO-JUDGE";
const workflows = [
  { icon: Scale, title: "Hackathon judging", text: "Inspect the actual submission against event requirements before scoring.", profile: "Versioned event rubric" },
  { icon: ListChecks, title: "Open-source readiness", text: "Verify licensing, documentation, tests, CI and configuration before release.", profile: "Release readiness checklist" },
  { icon: FileSearch, title: "Technical due diligence", text: "Check whether advertised AI integrations are visible in the implementation.", profile: "Claim-versus-code profile" },
];
const steps = [
  ["Pin the source", "Add a public GitHub repository. Every audit is tied to the exact commit and ruleset."],
  ["Check the evidence", "Deterministic checks inspect code and documentation. Nemotron can add bounded, cited analysis."],
  ["Make the decision", "Examine excerpts, resolve missing evidence and record the human review. No automatic judge score."],
];

function EvidenceReceipt() {
  return (
    <div className="hero-receipt" aria-label="Illustrative evidence receipt, not a live audit">
      <div className="receipt-orbit" aria-hidden="true"><div/><div/><div/></div>
      <div className="receipt-surface">
        <div className="receipt-top"><div className="receipt-title"><FileSearch size={18}/><span>Evidence trace</span></div><span className="receipt-demo">Illustrative</span></div>
        <div className="receipt-source"><div className="receipt-icon"><Github size={20}/></div><div><span className="receipt-label">Repository snapshot</span><strong>example / ledgerlens</strong></div><span className="receipt-tag"><GitCommitHorizontal size={14}/> 0000000</span></div>
        <div className="receipt-connector" aria-hidden="true"><span/></div>
        <div className="receipt-claim">
          <span className="receipt-label">Requirement · REQ-05</span><strong>NVIDIA model integration</strong>
          <div className="receipt-code"><div><Code2 size={15}/> agent/llm.py <span>line 8</span></div><pre><span>8</span> MODEL = <b>"nvidia/Nemotron..."</b></pre></div>
        </div>
        <div className="receipt-connector" aria-hidden="true"><span/></div>
        <div className="receipt-result"><CheckCircle2 size={21}/><div><strong>Evidence found</strong><p>Static reference only · runtime not verified</p></div></div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="product-landing min-h-screen overflow-x-clip bg-page">
      <LiquidHeader/>
      <main className="pt-16">
        <section className="landing-hero">
          <div className="hero-content">
            <div className="hero-license"><span className="hero-license-mark"><ShieldCheck size={14}/></span> Open-source repository verification · MIT</div>
            <h1>Every submission.<br/><span>Thoroughly examined.</span></h1>
            <p>Trace technical claims to repository evidence. Verify requirements, find missing deliverables, and make informed decisions without taking a README on faith.</p>
            <div className="hero-actions">
              <Link href="/submissions?new=1" className="hero-primary">Audit a repository <ArrowUpRight size={18}/></Link>
              <Link href="/overview" className="hero-secondary">Explore workspace</Link>
            </div>
            <div className="hero-facts"><span><GitCommitHorizontal size={16}/> Commit-pinned</span><span><ShieldCheck size={16}/> No code execution</span><span><Bot size={16}/> Nemotron assisted</span></div>
          </div>
          <EvidenceReceipt/>
        </section>
        <section className="landing-preview-region" aria-labelledby="preview-title">
          <div className="landing-section-heading"><div><h2 id="preview-title">The evidence, not just the verdict.</h2><p>Explore an example report. Select a finding to inspect the cited source.</p></div><span className="preview-demo-label">Interactive example · fictional data</span></div>
          <LandingPreview/>
        </section>
        <section id="features" className="landing-content-section">
          <div className="landing-section-heading"><div><h2>One engine. Three ways to review.</h2><p>Choose the checklist that fits your purpose. The evidence standard stays the same.</p></div></div>
          <div className="workflow-list">
            {workflows.map(({icon:Icon,title,text,profile})=><div key={title} className="workflow-row"><div className="workflow-icon"><Icon size={24}/></div><div><h3>{title}</h3><p>{text}</p></div><span>{profile}</span></div>)}
          </div>
        </section>
        <section id="how-it-works" className="landing-content-section landing-method">
          <div className="landing-section-heading"><div><h2>How it works</h2><p>From a repository URL to a reviewable evidence trail.</p></div></div>
          <ol className="method-steps">
            {steps.map(([title,text],i)=><li key={title}><span className="method-number">0{i+1}</span><div><h3>{title}</h3><p>{text}</p></div></li>)}
          </ol>
          <div className="method-boundary"><FlaskConical size={22}/><div><strong>Reproducibility is planned, not fabricated.</strong><p>Install, build and test commands are detected, but untrusted code is never executed on the application host. Unrun checks stay unverified.</p></div></div>
        </section>
        <section className="landing-final">
          <div><h2>Inspect the code. Keep the decision human.</h2><p>Deterministic checks work without a key. Connect Nebius Token Factory for optional NVIDIA Nemotron analysis.</p></div>
          <div className="hero-actions"><Link href="/submissions?new=1" className="hero-primary">Start an audit</Link><a href={REPO_URL} rel="noopener noreferrer" target="_blank" className="hero-secondary"><Github size={18}/> View source</a></div>
        </section>
      </main>
      <footer className="landing-footer"><span><strong>NEMO-JUDGE</strong> · <a href={REPO_URL+"/blob/main/LICENSE"} rel="noopener noreferrer" target="_blank">MIT licensed</a></span><span>NVIDIA Nemotron on Nebius Token Factory</span><a href={REPO_URL} rel="noopener noreferrer" target="_blank">GitHub <ArrowUpRight size={14}/></a></footer>
    </div>
  );
}
