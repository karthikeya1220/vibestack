"use client";

import React, { useState } from "react";
import type { ManifestPrompt } from "@vibestack/schema";
import type { StoredStack } from "@/lib/registry-store";

export function StackDetailClient({ stack }: { stack: StoredStack }) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [explainLikeNew, setExplainLikeNew] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: false,
    4: false,
  });

  const toggleChecklistStep = (step: number) => {
    setCheckedSteps((prev) => ({ ...prev, [step]: !prev[step] }));
  };

  const manifest = stack.manifest;
  const report = stack.report;
  const mcpEntries = Object.entries(manifest.mcps);

  const cliInstallCommand = `vibe add http://localhost:3000/api/stacks/${stack.slug} --strict`;

  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback
    }
  };

  const downloadJson = () => {
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${stack.slug}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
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

  const contextBudget = report.contextBudget ?? {
    mcpCount: mcpEntries.length,
    status: mcpEntries.length >= 7 ? "overloaded" : mcpEntries.length >= 5 ? "heavy" : "optimal",
    estimatedTokens: mcpEntries.length * 2500,
  };

  const budgetStyles = (status: string) => {
    switch (status) {
      case "optimal":
        return {
          pill: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
          bar: "bg-emerald-500",
          label: "Optimal Budget",
        };
      case "heavy":
        return {
          pill: "bg-amber-500/10 text-amber-400 border-amber-500/30",
          bar: "bg-amber-500",
          label: "Heavy Context",
        };
      case "overloaded":
      default:
        return {
          pill: "bg-rose-500/10 text-rose-400 border-rose-500/30",
          bar: "bg-rose-500",
          label: "Overloaded",
        };
    }
  };

  const defaultPrompts: ManifestPrompt[] = [
    {
      title: "Architecture & Data Model Plan",
      stage: "plan",
      prompt: `Analyze the ${manifest.name} stack requirements. Map core entities, external integrations, and security boundaries before writing code.`,
    },
    {
      title: "Incremental Scaffold & Verification",
      stage: "build",
      prompt: `Scaffold the application components incrementally using strict TypeScript. Run verification checks after each module.`,
    },
    {
      title: "Security & Boundary Audit",
      stage: "audit",
      prompt: `Audit the implementation for hardcoded secrets, unhandled errors, IDOR vulnerabilities, and verify all environment variables are documented.`,
    },
  ];

  const promptsToDisplay = manifest.prompts && manifest.prompts.length > 0 ? manifest.prompts : defaultPrompts;

  return (
    <div className="space-y-8 pb-16">
      {/* Title & Metadata Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {manifest.name}
            </h1>
            <span className="font-telemetry text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-white/10">
              v{manifest.version}
            </span>
            <span className="font-telemetry text-xs px-2 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-white/5">
              {manifest.slug}
            </span>
          </div>
          <p className="text-sm text-zinc-400 mt-2 max-w-2xl leading-relaxed">
            {manifest.description}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => copyToClipboard(JSON.stringify(manifest, null, 2), "json-manifest")}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-200 border border-white/10 transition font-telemetry"
          >
            {copiedKey === "json-manifest" ? "Copied!" : "Copy JSON"}
          </button>
          <button
            onClick={downloadJson}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs text-white font-medium transition shadow-sm font-telemetry"
          >
            Download .json
          </button>
        </div>
      </div>

      {/* 4-Step Launch Checklist Banner */}
      <div className="p-4 sm:p-5 rounded-2xl tactile-card border border-white/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-base">🚀</span>
            <span className="font-bold text-xs uppercase tracking-wider text-zinc-200 font-telemetry">
              4-Step Launch Sequence
            </span>
            <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 font-telemetry">
              {Object.values(checkedSteps).filter(Boolean).length}/4 Verified
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Follow these operational checkpoints to verify this bundle with zero guesswork.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full md:w-auto">
          {[
            { step: 1, label: "1. vibe add" },
            { step: 2, label: "2. Fill .env.local" },
            { step: 3, label: "3. vibe doctor" },
            { step: 4, label: "4. Run Prompt #1" },
          ].map((item) => (
            <button
              key={item.step}
              onClick={() => toggleChecklistStep(item.step)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-telemetry transition flex items-center justify-between gap-2 ${
                checkedSteps[item.step]
                  ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-300"
                  : "bg-zinc-950/80 border-white/10 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <span>{item.label}</span>
              <span>{checkedSteps[item.step] ? "✅" : "⚪"}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Audit Telemetry & Context Budget Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Readiness Score Card */}
        <div className="p-4 rounded-xl tactile-card border border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-zinc-400 font-telemetry block">
              Readiness Audit
            </span>
            <div className="text-2xl font-black font-telemetry text-white mt-1">
              {report.score}
              <span className="text-xs font-normal text-zinc-500">/100</span>
            </div>
            <span className="text-[11px] text-zinc-400 font-telemetry mt-0.5 block">
              {report.passed ? "✔ 7 rules passed" : "✖ Findings detected"}
            </span>
          </div>

          <div
            className={`px-3 py-1.5 rounded-lg border text-xl font-black font-telemetry ${gradeStyles(
              report.grade,
            )}`}
          >
            {report.grade}
          </div>
        </div>

        {/* Context Budget Footprint */}
        <div className="p-4 rounded-xl tactile-card border border-white/10 space-y-2">
          <div className="flex items-center justify-between text-xs font-telemetry">
            <span className="text-zinc-400">Context Footprint</span>
            <span
              className={`text-[10px] uppercase px-2 py-0.5 rounded border font-semibold ${
                budgetStyles(contextBudget.status).pill
              }`}
            >
              {budgetStyles(contextBudget.status).label}
            </span>
          </div>
          <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${budgetStyles(contextBudget.status).bar}`}
              style={{
                width: `${Math.min(100, Math.max(15, (contextBudget.mcpCount / 8) * 100))}%`,
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-zinc-400 font-telemetry">
            <span>~{contextBudget.estimatedTokens.toLocaleString()} tokens</span>
            <span>{contextBudget.mcpCount} MCPs active</span>
          </div>
        </div>

        {/* 1-Click CLI Install Box */}
        <div className="p-4 rounded-xl tactile-card border border-white/10 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs font-telemetry">
            <span className="text-zinc-400">CLI Install Command</span>
            <span className="text-emerald-400 text-[10px]">Strict Mode</span>
          </div>
          <div className="p-2 rounded bg-zinc-950 border border-white/10 font-telemetry text-xs text-emerald-400 truncate">
            <code>{cliInstallCommand}</code>
          </div>
          <button
            onClick={() => copyToClipboard(cliInstallCommand, "cli-detail-cmd")}
            className="w-full py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition flex items-center justify-center gap-1 font-telemetry"
          >
            <span>{copiedKey === "cli-detail-cmd" ? "✔ Copied" : "📋 Copy Install Command"}</span>
          </button>
        </div>
      </div>

      {/* Kickstarter Prompts Section */}
      <div className="p-5 sm:p-6 rounded-2xl tactile-card border border-white/10 space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2 font-telemetry">
              <span>🚀</span> Kickstarter Prompts (Plan → Build → Audit)
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Paste these sequentially into your agent after installation
            </p>
          </div>
          <span className="text-[10px] font-telemetry px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">
            3 Stages
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {promptsToDisplay.map((p, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl bg-zinc-950/80 border border-white/10 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-telemetry uppercase tracking-wider px-1.5 py-0.2 rounded border bg-blue-500/20 text-blue-300 border-blue-500/30">
                    Step 0{idx + 1}: {p.stage}
                  </span>
                  <button
                    onClick={() => copyToClipboard(p.prompt, `prompt-${idx}`)}
                    className="text-[10px] font-telemetry text-zinc-400 hover:text-white px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 transition"
                  >
                    {copiedKey === `prompt-${idx}` ? "Copied!" : "Copy"}
                  </button>
                </div>
                <h3 className="font-semibold text-xs text-zinc-100">{p.title}</h3>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">{p.prompt}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Two-Column Deep Inspection Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Included MCPs, Skills, and Rules */}
        <div className="space-y-6">
          {/* MCP Servers List */}
          <div className="p-5 rounded-2xl tactile-card border border-white/10 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 font-telemetry flex items-center gap-2">
              <span>🔌</span> Included MCP Servers ({mcpEntries.length})
            </h2>
            <div className="space-y-2.5">
              {mcpEntries.map(([name, mcp]) => (
                <div
                  key={name}
                  className="p-3 rounded-xl bg-zinc-950/80 border border-white/10 text-xs flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-200 font-telemetry">{name}</span>
                    <span className="font-telemetry text-[10px] px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400">
                      {mcp.type}
                    </span>
                  </div>
                  {mcp.type === "local" ? (
                    <div className="font-telemetry text-[11px] text-zinc-400 truncate">
                      command: {mcp.command} {(mcp.args ?? []).join(" ")}
                    </div>
                  ) : (
                    <div className="font-telemetry text-[11px] text-zinc-400 truncate">
                      url: {mcp.url}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Skills List */}
          <div className="p-5 rounded-2xl tactile-card border border-white/10 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-blue-400 font-telemetry flex items-center gap-2">
              <span>🧠</span> Included Skills ({manifest.skills.length})
            </h2>
            <div className="space-y-2.5">
              {manifest.skills.map((skill) => (
                <div
                  key={skill.slug}
                  className="p-3 rounded-xl bg-zinc-950/80 border border-white/10 text-xs flex flex-col gap-1"
                >
                  <span className="font-semibold text-zinc-200 font-telemetry">{skill.slug}</span>
                  <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed font-mono">
                    {skill.content.split("\n")[0] || skill.slug}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Environment Variables & Hints */}
        <div className="space-y-6">
          <div className="p-5 rounded-2xl tactile-card border border-white/10 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-amber-400 font-telemetry flex items-center gap-2">
              <span>🔑</span> Environment Variables ({Object.keys(manifest.env).length})
            </h2>
            <div className="space-y-2.5">
              {Object.entries(manifest.env).map(([key, desc]) => {
                const hint = manifest.envHints[key];
                return (
                  <div
                    key={key}
                    className="p-3 rounded-xl bg-zinc-950/80 border border-white/10 text-xs flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-telemetry font-bold text-amber-300">${`{${key}}`}</span>
                    </div>
                    <p className="text-[11px] text-zinc-300 leading-relaxed">{desc}</p>
                    {hint && (
                      <div className="mt-1 p-2 rounded bg-amber-500/10 border border-amber-500/20 text-amber-200 text-[11px] leading-relaxed">
                        <span className="font-bold">Hint: </span>
                        {hint}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
