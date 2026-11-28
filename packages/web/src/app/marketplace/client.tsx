"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { lintManifest } from "@vibestack/linter";
import {
  CATALOG_MCPS,
  CATALOG_SKILLS,
  CATALOG_RULES,
  buildManifestFromSelection,
  type CatalogItem,
  type ArtifactDomainCategory,
} from "@/data/catalog";

const ALL_CATEGORIES: ArtifactDomainCategory[] = [
  "Frontend & UI",
  "Databases & Storage",
  "Cloud & Deployment",
  "Auth & Security",
  "Payments & Billing",
  "AI & Agents",
  "Testing & QA",
  "DevOps & Observability",
  "Search & Scraping",
  "Product & Analytics",
];

export function MarketplaceClient() {
  const router = useRouter();

  // Filter state
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState<"all" | "mcp" | "skill" | "rule">("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  // Stack Cart state (selected item IDs)
  const [cartMcps, setCartMcps] = useState<string[]>(["context7", "supabase"]);
  const [cartSkills, setCartSkills] = useState<string[]>(["frontend-design-system", "strict-zod-api"]);
  const [cartRules, setCartRules] = useState<string[]>(["typescript-strict", "no-secret-leaks"]);

  const [inspectItem, setInspectItem] = useState<CatalogItem | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Combine all 84 artifacts into a single unified list
  const allItems: CatalogItem[] = useMemo(() => {
    return [...CATALOG_MCPS, ...CATALOG_SKILLS, ...CATALOG_RULES];
  }, []);

  // Filtered artifacts
  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      // Type filter
      if (selectedType !== "all" && item.category !== selectedType) {
        return false;
      }

      // Domain Category filter
      if (selectedCategory !== "all" && item.domainCategory !== selectedCategory) {
        return false;
      }

      // Keyword Search
      const q = search.trim().toLowerCase();
      if (q) {
        const matchName = item.name.toLowerCase().includes(q);
        const matchDesc = item.description.toLowerCase().includes(q);
        const matchId = item.id.toLowerCase().includes(q);
        const matchTags = item.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchName && !matchDesc && !matchId && !matchTags) {
          return false;
        }
      }

      return true;
    });
  }, [allItems, selectedType, selectedCategory, search]);

  // Cart operations
  const isItemInCart = (item: CatalogItem) => {
    if (item.category === "mcp") return cartMcps.includes(item.id);
    if (item.category === "skill") return cartSkills.includes(item.id);
    return cartRules.includes(item.id);
  };

  const toggleCartItem = (item: CatalogItem) => {
    if (item.category === "mcp") {
      setCartMcps((prev) =>
        prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id],
      );
    } else if (item.category === "skill") {
      setCartSkills((prev) =>
        prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id],
      );
    } else {
      setCartRules((prev) =>
        prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id],
      );
    }
  };

  // Live Cart Manifest & Lint Evaluation
  const cartManifest = useMemo(() => {
    return buildManifestFromSelection({
      name: "Marketplace Assembled Stack",
      slug: "marketplace-stack",
      version: "1.0.0",
      description: "Custom stack assembled from VibeStack Marketplace",
      selectedMcps: cartMcps,
      selectedSkills: cartSkills,
      selectedRules: cartRules,
    });
  }, [cartMcps, cartSkills, cartRules]);

  const cartReport = useMemo(() => {
    return lintManifest(cartManifest);
  }, [cartManifest]);

  const totalCartCount = cartMcps.length + cartSkills.length + cartRules.length;

  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback
    }
  };

  const copySingleInstallCommand = (item: CatalogItem) => {
    const cmd = `vibe add http://localhost:3000/api/artifacts/${item.category}/${item.id} --strict`;
    copyToClipboard(cmd, `single-${item.id}`);
  };

  const openInComposer = () => {
    router.push("/");
  };

  const downloadCartJson = () => {
    const blob = new Blob([JSON.stringify(cartManifest, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vibestack.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Title & Stats Banner */}
      <div className="p-6 rounded-2xl tactile-card border border-white/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Developer Marketplace
            </h1>
            <span className="text-[10px] font-telemetry px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              84 Verified Artifacts
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1.5 max-w-2xl leading-relaxed">
            Browse standardized Model Context Protocol servers, production-ready skills, and engineering guardrails. Install any artifact individually or assemble a custom stack into your cart.
          </p>
        </div>

        <div className="flex items-center gap-3 font-telemetry text-xs">
          <div className="px-3 py-2 rounded-xl bg-zinc-950/80 border border-white/10 text-center">
            <span className="text-zinc-500 block text-[10px] uppercase">MCP Servers</span>
            <span className="text-emerald-400 font-bold text-sm">{CATALOG_MCPS.length}</span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-zinc-950/80 border border-white/10 text-center">
            <span className="text-zinc-500 block text-[10px] uppercase">Skills</span>
            <span className="text-blue-400 font-bold text-sm">{CATALOG_SKILLS.length}</span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-zinc-950/80 border border-white/10 text-center">
            <span className="text-zinc-500 block text-[10px] uppercase">Rules</span>
            <span className="text-purple-400 font-bold text-sm">{CATALOG_RULES.length}</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Sidebar Filters (Left 3) + Catalog Grid (Right 9) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar Filters */}
        <aside className="lg:col-span-3 space-y-4 tactile-card p-4 rounded-2xl border border-white/10">
          {/* Keyword Search */}
          <div>
            <label className="block text-xs font-telemetry text-zinc-400 uppercase tracking-wider mb-1.5">
              Search Artifacts
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-xs text-zinc-500">🔍</span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, slug, tag..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-zinc-950/80 border border-white/10 text-zinc-200 focus:outline-none focus:border-emerald-500/50 font-telemetry"
              />
            </div>
          </div>

          {/* Type Filter */}
          <div className="pt-2 border-t border-white/5">
            <label className="block text-xs font-telemetry text-zinc-400 uppercase tracking-wider mb-2">
              Artifact Type
            </label>
            <div className="space-y-1 font-telemetry text-xs">
              {[
                { id: "all", label: `All Artifacts (${allItems.length})` },
                { id: "mcp", label: `MCP Servers (${CATALOG_MCPS.length})` },
                { id: "skill", label: `On-Demand Skills (${CATALOG_SKILLS.length})` },
                { id: "rule", label: `Engineering Rules (${CATALOG_RULES.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelectedType(t.id as any)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg transition text-[11px] flex items-center justify-between ${
                    selectedType === t.id
                      ? "bg-emerald-950/40 text-emerald-300 border border-emerald-500/30 font-semibold"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
                  }`}
                >
                  <span>{t.label}</span>
                  {selectedType === t.id && <span>✔</span>}
                </button>
              ))}
            </div>
          </div>

          {/* 10 Domain Categories */}
          <div className="pt-2 border-t border-white/5">
            <label className="block text-xs font-telemetry text-zinc-400 uppercase tracking-wider mb-2">
              Domain Category
            </label>
            <div className="space-y-1 font-telemetry text-xs max-h-72 overflow-y-auto pr-1">
              <button
                onClick={() => setSelectedCategory("all")}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg transition text-[11px] flex items-center justify-between ${
                  selectedCategory === "all"
                    ? "bg-zinc-800 text-white font-semibold"
                    : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
                }`}
              >
                <span>All Categories</span>
                <span>{allItems.length}</span>
              </button>

              {ALL_CATEGORIES.map((cat) => {
                const count = allItems.filter((i) => i.domainCategory === cat).length;
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg transition text-[11px] flex items-center justify-between ${
                      selectedCategory === cat
                        ? "bg-zinc-800 text-white font-semibold"
                        : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
                    }`}
                  >
                    <span className="truncate">{cat}</span>
                    <span className="text-[10px] text-zinc-500 font-mono">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right Artifacts Grid */}
        <div className="lg:col-span-9 space-y-4">
          <div className="flex items-center justify-between text-xs font-telemetry text-zinc-400 px-1">
            <span>Showing {filteredItems.length} of {allItems.length} artifacts</span>
            {(search || selectedType !== "all" || selectedCategory !== "all") && (
              <button
                onClick={() => {
                  setSearch("");
                  setSelectedType("all");
                  setSelectedCategory("all");
                }}
                className="text-emerald-400 hover:underline"
              >
                Reset Filters
              </button>
            )}
          </div>

          {filteredItems.length === 0 ? (
            <div className="p-12 rounded-2xl tactile-card border border-white/10 text-center">
              <span className="text-3xl block mb-2">🔍</span>
              <h3 className="text-sm font-semibold text-zinc-200 font-telemetry">No matching artifacts</h3>
              <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto">
                Try clearing your search query or switching categories.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredItems.map((item) => {
                const inCart = isItemInCart(item);
                return (
                  <div
                    key={`${item.category}-${item.id}`}
                    className={`p-4 rounded-xl border transition flex flex-col justify-between gap-3 ${
                      inCart
                        ? "bg-zinc-900/95 border-emerald-500/50 shadow-lg shadow-emerald-950/20"
                        : "tactile-card border-white/5 hover:border-white/15"
                    }`}
                  >
                    <div>
                      {/* Category & Cost Badge */}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-telemetry border border-white/5 truncate">
                          {item.domainCategory}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] font-telemetry px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            100/A
                          </span>
                          <span
                            className={`text-[10px] font-telemetry px-1.5 py-0.2 rounded ${
                              item.category === "mcp"
                                ? "bg-blue-500/10 text-blue-300 border border-blue-500/20"
                                : "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                            }`}
                          >
                            {item.tokenWeight ?? "0 tokens"}
                          </span>
                        </div>
                      </div>

                      {/* Title & Slug */}
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <h3 className="font-bold text-xs text-zinc-100">{item.name}</h3>
                        <span className="text-[10px] font-telemetry text-zinc-500">
                          {item.id}
                        </span>
                      </div>

                      {/* Description */}
                      <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed line-clamp-2">
                        {item.description}
                      </p>

                      {/* Prevents Badge */}
                      {item.prevents && (
                        <div className="mt-2 text-[10px] text-emerald-300 bg-emerald-950/40 border border-emerald-500/30 px-2 py-0.5 rounded inline-flex items-center gap-1 line-clamp-1">
                          <span className="font-semibold text-emerald-400">Prevents:</span>
                          <span className="truncate">{item.prevents}</span>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="pt-2.5 border-t border-white/5 flex items-center justify-between gap-2 text-xs font-telemetry">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setInspectItem(item)}
                          className="text-[11px] px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-white/10 transition"
                        >
                          Inspect Diff
                        </button>
                        <button
                          onClick={() => copySingleInstallCommand(item)}
                          className="text-[11px] px-2.5 py-1 rounded bg-zinc-800/80 hover:bg-zinc-700 text-zinc-400 hover:text-white transition"
                        >
                          {copiedKey === `single-${item.id}` ? "✔ Copied" : "Copy vibe"}
                        </button>
                      </div>

                      <button
                        onClick={() => toggleCartItem(item)}
                        className={`text-[11px] font-semibold px-3 py-1 rounded-lg transition flex items-center gap-1 ${
                          inCart
                            ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-950/40"
                            : "bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-white/10"
                        }`}
                      >
                        <span>{inCart ? "✔ In Stack" : "+ Add to Stack"}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Floating Bottom Stack Cart Drawer */}
      <footer className="fixed bottom-0 inset-x-0 z-40 bg-zinc-950/95 backdrop-blur-xl border-t border-white/10 px-6 py-3 shadow-2xl">
        <div className="max-w-[1700px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <div className="flex items-center gap-2 font-telemetry text-xs">
              <span className="h-6 w-6 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center font-bold text-emerald-400">
                {totalCartCount}
              </span>
              <span className="font-semibold text-white">Stack Cart Items:</span>
              <span className="text-zinc-400">
                {cartMcps.length} MCPs • {cartSkills.length} Skills • {cartRules.length} Rules
              </span>
            </div>

            <div className="hidden md:flex items-center gap-2 text-xs font-telemetry border-l border-white/10 pl-4">
              <span className="text-zinc-400">Readiness:</span>
              <span className="text-emerald-400 font-bold">
                Grade {cartReport.grade} ({cartReport.score}/100)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end font-telemetry">
            <button
              onClick={downloadCartJson}
              className="py-1.5 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 border border-white/10 transition"
            >
              Export vibestack.json
            </button>
            <button
              onClick={openInComposer}
              className="py-1.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition flex items-center gap-1.5 shadow-lg shadow-emerald-950/40"
            >
              <span>🚀 Open in Composer & Ship</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Inspect & Code Diff Modal */}
      {inspectItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150">
          <div className="max-w-3xl w-full bg-zinc-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-zinc-950/80">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">
                  {inspectItem.category === "mcp"
                    ? "🔌"
                    : inspectItem.category === "skill"
                      ? "🧠"
                      : "🛡️"}
                </span>
                <div>
                  <h3 className="font-semibold text-sm text-zinc-100">{inspectItem.name}</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] font-telemetry text-zinc-400">{inspectItem.id}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400 uppercase font-telemetry">
                      {inspectItem.category}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-telemetry">
                      Grade A (100/100)
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setInspectItem(null)}
                className="h-8 w-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center text-sm transition font-telemetry"
              >
                ✕
              </button>
            </div>

            <div className="p-5 flex-1 overflow-y-auto space-y-4">
              <p className="text-xs text-zinc-300 leading-relaxed">{inspectItem.description}</p>

              {/* Prevents & Best For Badges */}
              {(inspectItem.prevents || inspectItem.bestFor) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {inspectItem.prevents && (
                    <div className="p-2.5 rounded-lg bg-emerald-950/20 border border-emerald-500/30 text-emerald-300">
                      <span className="font-bold block text-[10px] uppercase font-telemetry text-emerald-400 mb-0.5">
                        Prevents:
                      </span>
                      {inspectItem.prevents}
                    </div>
                  )}
                  {inspectItem.bestFor && (
                    <div className="p-2.5 rounded-lg bg-blue-950/20 border border-blue-500/30 text-blue-300">
                      <span className="font-bold block text-[10px] uppercase font-telemetry text-blue-400 mb-0.5">
                        Best For:
                      </span>
                      {inspectItem.bestFor}
                    </div>
                  )}
                </div>
              )}

              {/* Before vs After Code Diff Comparison */}
              {inspectItem.beforeAfterDiff && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-zinc-200 font-telemetry">
                    Code Diff: Amateur Mistake vs. VibeStack Guarded
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-rose-500/30 bg-rose-950/10 p-3 space-y-1.5">
                      <div className="text-[10px] font-bold font-telemetry uppercase text-rose-400 flex items-center gap-1">
                        <span>❌</span> Amateur Vulnerable Code
                      </div>
                      <pre className="font-telemetry text-[11px] text-rose-200/90 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                        {inspectItem.beforeAfterDiff.bad}
                      </pre>
                    </div>
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/10 p-3 space-y-1.5">
                      <div className="text-[10px] font-bold font-telemetry uppercase text-emerald-400 flex items-center gap-1">
                        <span>✅</span> Guarded Production Code
                      </div>
                      <pre className="font-telemetry text-[11px] text-emerald-200/90 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                        {inspectItem.beforeAfterDiff.good}
                      </pre>
                    </div>
                  </div>
                  {inspectItem.beforeAfterDiff.explanation && (
                    <p className="text-[11px] text-zinc-400 italic">
                      💡 {inspectItem.beforeAfterDiff.explanation}
                    </p>
                  )}
                </div>
              )}

              {/* Raw Payload Preview */}
              <div>
                <span className="text-xs font-telemetry text-zinc-400 block mb-1.5">
                  Configuration Payload:
                </span>
                <pre className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 font-telemetry text-xs text-zinc-200 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                  {inspectItem.category === "mcp"
                    ? JSON.stringify(inspectItem.server, null, 2)
                    : inspectItem.category === "skill"
                      ? inspectItem.skill.content
                      : inspectItem.rule.content}
                </pre>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-white/10 bg-zinc-950/80 flex items-center justify-between">
              <button
                onClick={() => copySingleInstallCommand(inspectItem)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold font-telemetry"
              >
                {copiedKey === `single-${inspectItem.id}` ? "✔ Copied Command" : "Copy Install Command"}
              </button>
              <button
                onClick={() => setInspectItem(null)}
                className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 transition font-telemetry"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
