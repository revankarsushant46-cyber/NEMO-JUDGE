"use client";

import Link from "next/link";
import { Github, Menu, X } from "lucide-react";
import { useState } from "react";
import { Wordmark } from "./AppShell";

const REPO_URL = "https://github.com/revankarsushant46-cyber/NEMO-JUDGE";
export function LiquidHeader() {
  const [open,setOpen]=useState(false);
  return <header className="signal-nav">
    <div className="signal-nav-inner">
      <Link href="/" aria-label="Nemo Judge homepage"><Wordmark/></Link>
      <nav className="signal-nav-links" aria-label="Website navigation">
        <a href="#features">Features</a><a href="#how-it-works">How it works</a>
        <Link href="/support">Support</Link><Link href="/privacy">Privacy</Link>
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer"><Github size={15}/> GitHub</a>
      </nav>
      <div className="signal-nav-right"><Link href="/login" className="signal-nav-cta">Sign in</Link><button className="signal-menu" aria-label={open?"Close navigation":"Open navigation"} aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?<X size={20}/>:<Menu size={20}/>}</button></div>
    </div>
    {open&&<nav className="signal-mobile-nav" aria-label="Mobile website navigation"><a href="#features" onClick={()=>setOpen(false)}>Features</a><a href="#how-it-works" onClick={()=>setOpen(false)}>How it works</a><Link href="/support" onClick={()=>setOpen(false)}>Support</Link><Link href="/privacy" onClick={()=>setOpen(false)}>Privacy</Link><Link href="/login" onClick={()=>setOpen(false)}>Sign in</Link><a href={REPO_URL} target="_blank" rel="noopener noreferrer">GitHub</a></nav>}
  </header>
}
