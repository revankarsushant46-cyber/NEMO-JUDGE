import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://127.0.0.1:3000"),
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
