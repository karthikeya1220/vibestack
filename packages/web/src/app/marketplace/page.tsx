import type { Metadata } from "next";
import Link from "next/link";
import { MarketplaceClient } from "./client";

export const metadata: Metadata = {
  title: "Marketplace | VibeStack",
  description:
    "Explore 80+ verified, Grade-A Model Context Protocol servers, skills, and rules for AI agents.",
};

export default function MarketplacePage() {
  return (
    <div className="min-h-screen text-zinc-100 flex flex-col pb-28">
      {/* Top Header */}
      <header className="border-b border-white/10 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-30 px-6 py-3.5 flex items-center justify-between shadow-2xl">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="h-8 w-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center font-mono font-bold text-emerald-400 text-lg hover:border-emerald-400 transition"
          >
            ⚡
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-tight text-white text-base">VibeStack</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 font-telemetry">
                Marketplace (80+ Verified)
              </span>
            </div>
            <p className="text-xs text-zinc-400 hidden sm:block">
              Single-artifact installs and stack composer for autonomous coding agents
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="text-xs font-medium text-zinc-300 hover:text-white px-3 py-1.5 rounded-lg bg-zinc-900/80 hover:bg-zinc-800 border border-white/10 transition flex items-center gap-1.5 font-telemetry"
          >
            <span>🎛️</span> Composer
          </Link>
          <Link
            href="/explore"
            className="text-xs font-medium text-zinc-300 hover:text-white px-3 py-1.5 rounded-lg bg-zinc-900/80 hover:bg-zinc-800 border border-white/10 transition flex items-center gap-1.5 font-telemetry"
          >
            <span>🌐</span> Explore Stacks
          </Link>
          <span className="text-xs font-telemetry text-zinc-400 hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900/80 border border-white/10">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            100/100 Grade A Verified
          </span>
        </div>
      </header>

      {/* Main Marketplace Content */}
      <main className="flex-1 max-w-[1700px] w-full mx-auto p-4 sm:p-6">
        <MarketplaceClient />
      </main>
    </div>
  );
}
