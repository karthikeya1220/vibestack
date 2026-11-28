import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VibeStack | Tactile Mission Control & Agent Launchpad",
  description:
    "Amateur-proof, complete app-building launchpad. Design, audit, and export production-ready agent bundles for OpenCode, Antigravity, and Cursor.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full">
      <body className="min-h-full bg-mission-control text-zinc-100 antialiased selection:bg-emerald-500/25 selection:text-emerald-300">
        {children}
      </body>
    </html>
  );
}
