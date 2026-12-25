"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ExternalLink } from "lucide-react";
import { Wordmark } from "./AppShell";

const REPO_URL = "https://github.com/revankarsushant46-cyber/NEMO-JUDGE";

/**
 * Interactive ultra-translucent glass header that refracts the aurora/wireframes
 * behind it, gently intensifies blur on scroll, and tracks cursor specular highlight.
 */
export function LiquidHeader() {
  const ref = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleMove = (e: React.MouseEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--hx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--hy", `${e.clientY - rect.top}px`);
  };

  return (
    <header
      ref={ref}
      onMouseMove={handleMove}
      className={`group/hdr fixed inset-x-0 top-0 z-30 border-b transition-all duration-300 ${
        scrolled
          ? "border-line-strong/60 bg-page/35 shadow-[0_12px_36px_-18px_rgba(0,0,0,0.75)] backdrop-blur-xl backdrop-saturate-150"
          : "border-white/[0.06] bg-page/15 backdrop-blur-md backdrop-saturate-125"
      }`}
    >
      {/* Interactive cursor-reactive lime/violet glass sheen */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/hdr:opacity-100"
        style={{
          background:
            "radial-gradient(360px circle at var(--hx, 50%) var(--hy, 50%), rgba(194,240,74,0.10), rgba(168,152,232,0.06) 42%, transparent 72%)",
        }}
      />
      {/* Subtle top specular glass rim */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
      />
      {/* Active bottom highlight that deepens on scroll */}
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-accent/35 to-transparent transition-opacity duration-300 ${
          scrolled ? "opacity-80" : "opacity-25"
        }`}
      />

      <div className="relative flex h-16 w-full items-center justify-between px-5 sm:px-8 lg:px-12">
        <Link href="/" className="transition-transform duration-200 hover:scale-[1.02]">
          <Wordmark />
        </Link>
        <nav className="flex items-center gap-2 text-[13px]">
          <a
            href="#features"
            className="hidden rounded-md px-3 py-1.5 text-muted transition-colors hover:bg-white/[0.06] hover:text-ink sm:inline"
          >
            Features
          </a>
          <a
            href="#how-it-works"
            className="hidden rounded-md px-3 py-1.5 text-muted transition-colors hover:bg-white/[0.06] hover:text-ink sm:inline"
          >
            How it works
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1 rounded-md px-3 py-1.5 text-muted transition-colors hover:bg-white/[0.06] hover:text-ink sm:inline-flex"
          >
            GitHub <ExternalLink className="h-3 w-3" />
          </a>
          <Link
            href="/overview"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-accent/40 bg-accent-soft/75 px-4 font-medium text-accent backdrop-blur-md transition-all hover:bg-accent hover:text-page hover:shadow-glow"
          >
            Open app <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </nav>
      </div>
    </header>
  );
}
