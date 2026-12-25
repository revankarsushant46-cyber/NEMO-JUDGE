import type { Config } from "tailwindcss";

// Design tokens: deep obsidian graphite with a subtle green undertone,
// electric lime identity (#C2F04A), and muted ultraviolet (#A898E8) for AI-assisted signals.
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        page: "#070907",
        surface: "#0F130F",
        elevated: "#151B15",
        subtle: "#192019",
        ink: "#F2F5EE",
        muted: "#9AA396",
        faint: "#6A7366",
        line: { DEFAULT: "#222921", strong: "#333D31" },
        accent: { DEFAULT: "#C2F04A", hover: "#D6F97D", soft: "#1C270E", ink: "#C9F55B" },
        violet: { DEFAULT: "#A898E8", soft: "#1D1830" },
        ok: { DEFAULT: "#9CE05A", soft: "#172510" },
        warn: { DEFAULT: "#F0BC4D", soft: "#2A210E" },
        bad: { DEFAULT: "#F47B6E", soft: "#2D1614" },
        neutral: { DEFAULT: "#A3ABA0", soft: "#1C211B" },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "Menlo", "Consolas", "monospace"],
      },
      borderRadius: {
        DEFAULT: "10px",
        md: "12px",
        lg: "16px",
        xl: "20px",
      },
      boxShadow: {
        card: "0 1px 0 rgba(255,255,255,0.04) inset, 0 12px 32px -16px rgba(0,0,0,0.75)",
        bento: "0 1px 0 rgba(255,255,255,0.05) inset, 0 20px 50px -24px rgba(0,0,0,0.85)",
        pop: "0 28px 64px -16px rgba(0,0,0,0.8), 0 0 0 1px rgba(194,240,74,0.09)",
        glow: "0 0 0 1px rgba(194,240,74,0.35), 0 12px 36px -10px rgba(194,240,74,0.28)",
        "glow-violet": "0 0 0 1px rgba(168,152,232,0.35), 0 12px 36px -10px rgba(168,152,232,0.25)",
      },
      fontSize: {
        "2xs": ["11px", "16px"],
      },
      keyframes: {
        rise: { from: { opacity: "0", transform: "translateY(10px)" }, to: { opacity: "1", transform: "none" } },
        fade: { from: { opacity: "0" }, to: { opacity: "1" } },
        slideIn: { from: { transform: "translateX(28px)", opacity: "0" }, to: { transform: "none", opacity: "1" } },
        scaleIn: { from: { opacity: "0", transform: "scale(0.96) translateY(8px)" }, to: { opacity: "1", transform: "none" } },
        shimmer: { "0%": { backgroundPosition: "-200% 0" }, "100%": { backgroundPosition: "200% 0" } },
        pulseDot: { "0%, 100%": { opacity: "1" }, "50%": { opacity: "0.4" } },
        floatSlow: {
          "0%, 100%": { transform: "translate3d(0, 0, 0) scale(1)" },
          "50%": { transform: "translate3d(18px, -12px, 0) scale(1.04)" },
        },
        beam: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(220%)" },
        },
      },
      animation: {
        rise: "rise 420ms cubic-bezier(0.16, 1, 0.3, 1) both",
        fade: "fade 200ms ease-out both",
        slideIn: "slideIn 260ms cubic-bezier(0.16, 1, 0.3, 1) both",
        scaleIn: "scaleIn 220ms cubic-bezier(0.16, 1, 0.3, 1) both",
        shimmer: "shimmer 1.8s ease-in-out infinite",
        pulseDot: "pulseDot 2s ease-in-out infinite",
        floatSlow: "floatSlow 14s ease-in-out infinite",
        beam: "beam 3.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
