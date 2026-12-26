import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ToastProvider } from "@/components/ui";

const inter = localFont({ src: "./fonts/Inter.woff2", weight: "100 900", variable: "--font-inter", display: "swap" });
const mono = localFont({ src: "./fonts/JetBrainsMono.woff2", weight: "100 800", variable: "--font-mono", display: "swap", preload: false });

export const metadata: Metadata = {
  title: "NEMO-JUDGE — Every submission. Thoroughly examined.",
  description:
    "Verify hackathon requirements, trace technical claims to repository evidence, and give judges a clearer path from repository to evaluation.",
  openGraph: {
    title: "NEMO-JUDGE — Every submission. Thoroughly examined.",
    description:
      "Evidence-backed repository verification, claim-vs-code analysis with NVIDIA Nemotron on Nebius, and human-led rubric scoring.",
    images: [{ url: "/logo-card.png", alt: "NemoJudge logo" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "NEMO-JUDGE — Every submission. Thoroughly examined.",
    description: "Evidence-backed repository verification for hackathon judging, OSS readiness, and due diligence.",
    images: ["/logo-card.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`}>
      <body className="min-h-screen bg-page font-sans text-[14px] text-ink antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
