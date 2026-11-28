import Link from "next/link";
import { registryStore } from "@/lib/registry-store";
import { ExploreClient } from "./client";

export const metadata = {
  title: "Explore Registry | VibeStack",
  description: "Browse, audit, and install production-ready multi-agent stack bundles.",
};

export default async function ExplorePage() {
  const stacks = await registryStore.list();

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      {/* Top Header */}
      <header className="border-b border-zinc-800/80 bg-zinc-900/60 backdrop-blur sticky top-0 z-30 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="h-8 w-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center font-mono font-bold text-emerald-400 text-lg hover:bg-emerald-500/30 transition"
          >
            ⚡
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <Link href="/" className="font-bold tracking-tight text-white text-base hover:underline">
                VibeStack
              </Link>
              <span className="text-zinc-600">/</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-emerald-400 border border-zinc-700/60 font-mono">
                Explore Registry
              </span>
            </div>
            <p className="text-xs text-zinc-400">Discover and install verified multi-agent stacks</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/marketplace"
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300 px-3 py-1.5 rounded-lg bg-emerald-950/20 hover:bg-emerald-950/40 border border-emerald-500/30 transition flex items-center gap-1.5"
          >
            <span>🛍️</span> Marketplace (80+)
          </Link>
          <Link
            href="/"
            className="text-xs text-zinc-300 hover:text-white px-3.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 transition flex items-center gap-1.5"
          >
            <span>✨</span> Open Composer
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-8 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-zinc-800">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Public Agent Stack Registry
            </h1>
            <p className="text-sm text-zinc-400 mt-1.5 max-w-2xl">
              Curated, production-readiness audited bundles for OpenCode, Antigravity, and Cursor.
              Every stack is tested against 6 deterministic security rules.
            </p>
          </div>
          <div className="text-xs font-mono text-zinc-500">
            {stacks.length} Stacks Available
          </div>
        </div>

        <ExploreClient initialStacks={stacks} />
      </main>
    </div>
  );
}
