import type { Config } from "tailwindcss";

// Design tokens: dark graphite with a green undertone, vivid lime identity
// (≈ oklch(0.89 0.2 128)), muted violet for AI-assisted content.
// Every component uses these tokens, so the whole app shares one theme.
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        page: "#0A0C0A",
        surface: "#121612",
        subtle: "#1A1F1A",
        ink: "#ECEFE8",
        muted: "#9BA197",
        faint: "#6F766B",
        line: { DEFAULT: "#252B24", strong: "#353C33" },
        accent: { DEFAULT: "#C2F04A", hover: "#D4F77A", soft: "#1E2810", ink: "#C2F04A" },
        violet: { DEFAULT: "#A898E8", soft: "#1E1A2E" },
        ok: { DEFAULT: "#A6E05A", soft: "#1A2512" },
        warn: { DEFAULT: "#E6B54A", soft: "#2A2210" },
        bad: { DEFAULT: "#F07A6E", soft: "#2C1715" },
        neutral: { DEFAULT: "#A3A89E", soft: "#1E221D" },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "Menlo", "Consolas", "monospace"],
      },
      borderRadius: {
        DEFAULT: "8px",
        md: "10px",
        lg: "14px",
      },
      boxShadow: {
        card: "0 1px 0 rgba(255,255,255,0.03) inset, 0 8px 24px -12px rgba(0,0,0,0.6)",
        pop: "0 24px 48px -12px rgba(0,0,0,0.7), 0 0 0 1px rgba(194,240,74,0.06)",
        glow: "0 0 0 1px rgba(194,240,74,0.25), 0 8px 24px -8px rgba(194,240,74,0.25)",
      },
      fontSize: {
        "2xs": ["11px", "16px"],
      },
      keyframes: {
        rise: { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } },
      },
      animation: {
        rise: "rise 320ms cubic-bezier(0.2, 0.7, 0.2, 1) both",
      },
    },
  },
  plugins: [],
};

export default config;
