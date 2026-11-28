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
    const cmd = `vibe add http://localhost:3000/api/stacks/${slug} --strict`;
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
      <div className="p-4 rounded-xl tactile-card border border-white/10 flex flex-col md:flex-row items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 w-full">
          <span className="absolute left-3.5 top-2.5 text-zinc-500 text-xs">🔍</span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search stacks by name, slug, or keywords..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg bg-zinc-950/80 border border-white/10 text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/50 font-telemetry"
          />
        </div>

        {/* MCP Filter */}
        <div className="flex items-center gap-2 w-full md:w-auto font-telemetry">
          <select
            value={selectedMcp}
            onChange={(e) => setSelectedMcp(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg bg-zinc-950/80 border border-white/10 text-zinc-300 focus:outline-none focus:border-emerald-500/50 cursor-pointer"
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
            className="px-3 py-2 text-xs rounded-lg bg-zinc-950/80 border border-white/10 text-zinc-300 focus:outline-none focus:border-emerald-500/50 cursor-pointer"
          >
            <option value="all">All Grades</option>
            <option value="A">Grade A (90-100)</option>
            <option value="passed">Passed Only</option>
          </select>
        </div>
      </div>

      {/* Stack Cards Grid */}
      {filteredStacks.length === 0 ? (
        <div className="p-12 rounded-2xl tactile-card border border-white/10 text-center">
          <span className="text-3xl block mb-2">📦</span>
          <h3 className="text-sm font-semibold text-zinc-200 font-telemetry">No matching stacks found</h3>
          <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto">
            Try adjusting your search query or reset the MCP tool filter.
          </p>
          <button
            onClick={() => {
              setSearch("");
              setSelectedMcp("all");
              setGradeFilter("all");
            }}
            className="mt-4 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-300 transition font-telemetry"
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
                className="p-5 rounded-2xl tactile-card border border-white/10 transition flex flex-col justify-between gap-4 group hover:border-white/20"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/stacks/${stack.slug}`}
                      className="font-bold text-sm text-zinc-100 group-hover:text-emerald-400 transition"
                    >
                      {stack.name}
                    </Link>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border font-telemetry shrink-0 ${gradeStyles(
                        stack.report.grade,
                      )}`}
                    >
                      Grade {stack.report.grade} ({stack.report.score})
                    </span>
                  </div>

                  <p className="text-xs text-zinc-400 mt-2 line-clamp-2 leading-relaxed">
                    {stack.description}
                  </p>

                  <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                    {mcps.map((m) => (
                      <span
                        key={m}
                        className="font-telemetry text-[10px] px-2 py-0.5 rounded bg-zinc-800/80 text-zinc-300 border border-white/5"
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-white/5 flex items-center justify-between text-xs font-telemetry">
                  <div className="text-zinc-500 text-[11px] flex items-center gap-1.5">
                    <span>{mcpCount} MCPs</span>
                    <span>•</span>
                    <span>{skillCount} Skills</span>
                    <span>•</span>
                    <span>{ruleCount} Rules</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => copyInstallCommand(stack.slug)}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-white/10 transition flex items-center gap-1"
                    >
                      {copiedSlug === stack.slug ? "✔ Copied" : "Copy vibe"}
                    </button>
                    <Link
                      href={`/stacks/${stack.slug}`}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition font-medium"
                    >
                      Inspect →
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
