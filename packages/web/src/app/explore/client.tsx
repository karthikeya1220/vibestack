"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { StoredStack } from "@/lib/registry-store";

export function ExploreClient({ initialStacks }: { initialStacks: StoredStack[] }) {
  const [search, setSearch] = useState("");
  const [selectedMcp, setSelectedMcp] = useState<string>("all");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Extract unique MCP server names across all stacks
  const allMcpNames = useMemo(() => {
    const names = new Set<string>();
    for (const stack of initialStacks) {
      Object.keys(stack.manifest.mcps).forEach((m) => names.add(m));
    }
    return Array.from(names).sort();
  }, [initialStacks]);

  // Filter stacks
  const filteredStacks = useMemo(() => {
    return initialStacks.filter((stack) => {
      // Search text match
      const q = search.trim().toLowerCase();
      if (q) {
        const matchName = stack.name.toLowerCase().includes(q);
        const matchSlug = stack.slug.toLowerCase().includes(q);
        const matchDesc = stack.description.toLowerCase().includes(q);
        if (!matchName && !matchSlug && !matchDesc) return false;
      }

      // MCP filter
      if (selectedMcp !== "all") {
        if (!stack.manifest.mcps[selectedMcp]) return false;
      }

      // Grade filter
      if (gradeFilter === "A" && stack.report.grade !== "A") return false;
      if (gradeFilter === "passed" && !stack.report.passed) return false;

      return true;
    });
  }, [initialStacks, search, selectedMcp, gradeFilter]);

  const copyInstallCommand = async (slug: string) => {
    const cmd = `npx @vibestack/cli add http://localhost:3000/api/stacks/${slug} --strict`;
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      // Fallback
    }
  };

  const gradeStyles = (grade: string) => {
    switch (grade) {
      case "A":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";
      case "B":
        return "bg-emerald-500/10 text-emerald-300 border-emerald-500/30";
      case "C":
        return "bg-amber-500/10 text-amber-400 border-amber-500/30";
      case "D":
        return "bg-orange-500/10 text-orange-400 border-orange-500/30";
      case "F":
      default:
        return "bg-rose-500/10 text-rose-400 border-rose-500/30";
    }
  };

  return (
    <div className="space-y-6">
      {/* Search & Filter Bar */}
      <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800 flex flex-col md:flex-row items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 w-full">
          <span className="absolute left-3.5 top-2.5 text-zinc-500 text-xs">🔍</span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search stacks by name, slug, or keywords..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/50"
          />
        </div>

        {/* MCP Filter */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={selectedMcp}
            onChange={(e) => setSelectedMcp(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 focus:outline-none focus:border-emerald-500/50 cursor-pointer"
          >
            <option value="all">All MCP Tools</option>
            {allMcpNames.map((name) => (
              <option key={name} value={name}>
                MCP: {name}
              </option>
            ))}
          </select>

          {/* Grade Filter */}
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 focus:outline-none focus:border-emerald-500/50 cursor-pointer"
          >
            <option value="all">All Grades</option>
            <option value="A">Grade A (90-100)</option>
            <option value="passed">Passed Only</option>
          </select>
        </div>
      </div>

      {/* Stack Cards Grid */}
      {filteredStacks.length === 0 ? (
        <div className="p-12 rounded-2xl bg-zinc-900/40 border border-zinc-800 text-center">
          <span className="text-3xl block mb-2">📦</span>
          <h3 className="text-sm font-semibold text-zinc-200">No matching stacks found</h3>
          <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
            Try adjusting your search query or reset the MCP tool filter.
          </p>
          <button
            onClick={() => {
              setSearch("");
              setSelectedMcp("all");
              setGradeFilter("all");
            }}
            className="mt-4 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-300 transition"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredStacks.map((stack) => {
            const mcpCount = Object.keys(stack.manifest.mcps).length;
            const skillCount = stack.manifest.skills.length;
            const ruleCount = stack.manifest.rules.length;
            const mcps = Object.keys(stack.manifest.mcps);

            return (
              <div
                key={stack.slug}
                className="p-5 rounded-2xl bg-zinc-900/60 hover:bg-zinc-900/90 border border-zinc-800 hover:border-zinc-700 transition flex flex-col justify-between gap-4 group"
              >
                <div>
                  {/* Top Bar with Score / Grade Badge */}
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <div>
                      <h3 className="font-bold text-base text-white group-hover:text-emerald-300 transition">
                        {stack.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400">
                          v{stack.manifest.version}
                        </span>
                        <span className="font-mono text-[10px] text-zinc-500">
                          {stack.slug}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`px-2.5 py-1 rounded-lg border font-mono text-center shrink-0 ${gradeStyles(
                        stack.report.grade,
                      )}`}
                    >
                      <div className="text-xs font-black">{stack.report.grade}</div>
                      <div className="text-[10px] opacity-80">{stack.report.score}/100</div>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                    {stack.description}
                  </p>

                  {/* Components Count */}
                  <div className="mt-3 flex items-center gap-2 text-[11px] font-mono text-zinc-400">
                    <span className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800">
                      {mcpCount} MCPs
                    </span>
                    <span className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800">
                      {skillCount} Skills
                    </span>
                    <span className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800">
                      {ruleCount} Rules
                    </span>
                  </div>

                  {/* MCP Pills */}
                  {mcps.length > 0 && (
                    <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                      {mcps.map((mcp) => (
                        <span
                          key={mcp}
                          className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-950/30 text-emerald-300 border border-emerald-500/20"
                        >
                          {mcp}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                  <button
                    onClick={() => copyInstallCommand(stack.slug)}
                    className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition font-mono flex items-center gap-1.5 flex-1 justify-center"
                  >
                    <span>💻</span>
                    {copiedSlug === stack.slug ? "Copied Command!" : "Copy `vibe add`"}
                  </button>

                  <Link
                    href={`/stacks/${stack.slug}`}
                    className="text-xs px-3 py-1.5 rounded-lg bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 hover:text-emerald-300 border border-emerald-500/30 transition font-medium flex items-center gap-1"
                  >
                    Inspect <span>→</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
