import Link from "next/link";
import { notFound } from "next/navigation";
import { registryStore } from "@/lib/registry-store";
import { StackDetailClient } from "./client";

export default async function StackDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const stack = await registryStore.get(slug);

  if (!stack) {
    notFound();
  }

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
                Registry
              </span>
            </div>
            <p className="text-xs text-zinc-400">Shareable production-ready multi-agent stack</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/explore"
            className="text-xs text-zinc-300 hover:text-white px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 transition flex items-center gap-1.5"
          >
            <span>🌐</span> Explore Registry
          </Link>
          <Link
            href="/"
            className="text-xs text-zinc-300 hover:text-white px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 transition flex items-center gap-1.5"
          >
            <span>←</span> Back to Composer
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-8 flex flex-col gap-8">
        <StackDetailClient stack={stack} />
      </main>
    </div>
  );
}
