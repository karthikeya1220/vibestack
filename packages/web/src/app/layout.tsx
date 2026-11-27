import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VibeStack | Interactive Stack Composer & Readiness Hub",
  description:
    "Design, audit, and export production-ready agent bundles for OpenCode, Antigravity, and Cursor.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full">
      <body className="min-h-full bg-zinc-950 text-zinc-100 antialiased selection:bg-emerald-500/20 selection:text-emerald-300">
        {children}
      </body>
    </html>
  );
}
