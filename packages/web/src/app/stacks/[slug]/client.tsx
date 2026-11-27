"use client";

import React, { useState } from "react";
import type { ManifestPrompt } from "@vibestack/schema";
import type { StoredStack } from "@/lib/registry-store";

export function StackDetailClient({ stack }: { stack: StoredStack }) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [explainLikeNew, setExplainLikeNew] = useState(false);

  const manifest = stack.manifest;
  const report = stack.report;
  const mcpEntries = Object.entries(manifest.mcps);

  const cliInstallCommand = `npx @vibestack/cli add http://localhost:3000/api/stacks/${stack.slug} --strict`;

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
          label: "Optimal",
        };
      case "heavy":
        return {
          pill: "bg-amber-500/10 text-amber-400 border-amber-500/30",
          bar: "bg-amber-500",
          label: "Heavy",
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

  const stageBadgeStyle = (stage: string) => {
    switch (stage) {
      case "plan":
        return "bg-blue-500/20 text-blue-300 border-blue-500/30";
      case "build":
        return "bg-emerald-500/20 text-emerald-300 border-emerald-500/30";
      case "audit":
      default:
        return "bg-amber-500/20 text-amber-300 border-amber-500/30";
    }
  };

  return (
    <div className="space-y-8">
      {/* Title & Metadata Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-800">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {manifest.name}
            </h1>
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
              v{manifest.version}
            </span>
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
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
            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-200 border border-zinc-700 transition"
          >
            {copiedKey === "json-manifest" ? "Copied!" : "Copy JSON"}
          </button>
          <button
            onClick={downloadJson}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs text-white font-medium transition"
          >
            Download .json
          </button>
        </div>
      </div>

      {/* Production Readiness Score & Remote CLI Command Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        {/* Score & Grade Badge */}
        <div className="md:col-span-5 p-5 rounded-2xl bg-zinc-900/80 border border-zinc-800 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 font-mono">
              Readiness Audit
            </span>
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded font-mono border ${
                report.passed
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-rose-500/10 text-rose-400 border-rose-500/30"
              }`}
            >
              {report.passed ? "✔ PASSED" : "✖ FAILED"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 items-center my-1">
            <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-center">
              <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-mono block">
                Score
              </span>
              <div className="text-3xl font-black font-mono text-white mt-0.5">
                {report.score}
                <span className="text-sm font-normal text-zinc-500">/100</span>
              </div>
            </div>

            <div className={`p-3.5 rounded-xl border text-center font-mono ${gradeStyles(report.grade)}`}>
              <span className="text-[10px] uppercase tracking-wider block opacity-80">
                Grade
              </span>
              <div className="text-3xl font-black mt-0.5">{report.grade}</div>
            </div>
          </div>

          {/* Context Footprint Meter */}
          <div className="p-3 rounded-xl bg-zinc-950/80 border border-zinc-800/80 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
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
            <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono">
              <span>~{contextBudget.estimatedTokens.toLocaleString()} tokens</span>
              <span>{contextBudget.mcpCount} MCPs active</span>
            </div>
          </div>

          <div className="text-xs text-zinc-400 font-mono flex items-center justify-between pt-1">
            <span>Deterministic Rules</span>
            <span className="text-emerald-400">7 Verified</span>
          </div>
        </div>

        {/* Remote CLI Install Command */}
        <div className="md:col-span-7 p-5 rounded-2xl bg-zinc-900/80 border border-zinc-800 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300 font-mono flex items-center gap-1.5">
                <span>💻</span> 1-Command CLI Remote Install
              </span>
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                Strict Enabled
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Installs this stack bundle directly across OpenCode, Antigravity, and Cursor.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between font-mono text-xs text-emerald-400 overflow-x-auto">
            <code>{cliInstallCommand}</code>
            <button
              onClick={() => copyToClipboard(cliInstallCommand, "cli-install")}
              className="ml-3 px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 text-xs shrink-0 transition"
            >
              {copiedKey === "cli-install" ? "Copied!" : "Copy Command"}
            </button>
          </div>

          <div className="text-[11px] text-zinc-500 flex items-center gap-2">
            <span>• Pre-flight security audit</span>
            <span>• Automatic .bak backups</span>
            <span>• Deep-merge preserve user keys</span>
          </div>
        </div>
      </div>

      {/* First 3 Prompts to Run Card */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-b from-zinc-900 to-zinc-950 border border-zinc-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base">🚀</span>
              <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                First 3 Prompts to Run (Kickstarters)
              </h2>
              <span className="text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded">
                Plan → Build → Audit
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Paste these prompts sequentially into your AI agent (OpenCode, Antigravity, or Cursor) right after running <code className="text-emerald-400">vibe add</code>.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          {promptsToDisplay.map((p, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl bg-zinc-950/80 border border-zinc-800 flex flex-col justify-between gap-3 hover:border-zinc-700 transition"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${stageBadgeStyle(
                      p.stage,
                    )}`}
                  >
                    Step {idx + 1}: {p.stage}
                  </span>
                  <span className="text-[10px] text-zinc-500 font-mono">#{p.stage}</span>
                </div>
                <h3 className="text-xs font-bold text-zinc-200">{p.title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed font-sans bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800/80">
                  {p.prompt}
                </p>
              </div>

              <button
                onClick={() => copyToClipboard(p.prompt, `prompt-${idx}`)}
                className="w-full py-1.5 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700/80 text-xs font-mono transition flex items-center justify-center gap-1.5"
              >
                <span>{copiedKey === `prompt-${idx}` ? "✔" : "📋"}</span>
                <span>{copiedKey === `prompt-${idx}` ? "Copied Prompt!" : "Copy Prompt"}</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Itemized Audit Findings (if any) with Explain Like I'm New Toggle */}
      {report.findings.length > 0 && (
        <div className="p-5 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300 font-mono">
              Audit Findings ({report.findings.length})
            </h2>
            <button
              onClick={() => setExplainLikeNew(!explainLikeNew)}
              className={`text-xs px-2.5 py-1 rounded-lg border font-mono transition flex items-center gap-1.5 ${
                explainLikeNew
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  : "bg-zinc-800 text-zinc-400 border-zinc-700 hover:text-zinc-200"
              }`}
            >
              <span>💡</span> Explain Like I&apos;m New: {explainLikeNew ? "ON" : "OFF"}
            </button>
          </div>
          <div className="space-y-2">
            {report.findings.map((f, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs flex flex-col gap-1.5 font-mono"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase ${
                        f.severity === "error"
                          ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                          : f.severity === "warning"
                            ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                            : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                      }`}
                    >
                      {f.severity}
                    </span>
                    <span className="text-zinc-200 font-bold">{f.ruleId}</span>
                  </div>
                  <span className="text-zinc-400">
                    {f.penalty > 0 ? `-${f.penalty} pts` : "info"}
                  </span>
                </div>
                <div className="text-zinc-400 text-[11px]">
                  path: <span className="text-zinc-200">{f.path}</span>
                </div>
                {explainLikeNew && f.plainEnglish ? (
                  <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-200 font-sans text-xs leading-relaxed">
                    <span className="font-semibold block mb-0.5">Why this matters:</span>
                    {f.plainEnglish}
                  </div>
                ) : (
                  <div className="text-zinc-300 font-sans text-xs">{f.message}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Included Components Breakdown */}
      <div className="space-y-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-300 font-mono">
          Bundle Architecture ({mcpEntries.length} MCPs, {manifest.skills.length} Skills, {manifest.rules.length} Rules)
        </h2>

        {/* MCP Servers */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
            <span>🔌</span> Model Context Protocol Servers ({mcpEntries.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mcpEntries.map(([name, s]) => (
              <div key={name} className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-white font-mono">{name}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">
                      {s.type}
                    </span>
                  </div>
                  <div className="mt-2 text-xs font-mono text-zinc-400 bg-zinc-950 p-2 rounded border border-zinc-800/80 truncate">
                    {s.type === "local" ? `${s.command} ${(s.args ?? []).join(" ")}` : s.url}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Skills */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
            <span>🧠</span> Agent Skills ({manifest.skills.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {manifest.skills.map((skill) => (
              <div key={skill.slug} className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800">
                <span className="font-bold text-sm text-white font-mono">{skill.slug}</span>
                <div className="mt-2 text-xs text-zinc-400 bg-zinc-950 p-2.5 rounded border border-zinc-800/80 font-mono max-h-28 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                  {skill.content}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Rules */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
            <span>🛡️</span> Engineering Rules ({manifest.rules.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {manifest.rules.map((rule) => (
              <div key={rule.slug} className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-white font-mono">{rule.slug}</span>
                  {rule.globs && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                      {rule.globs.join(", ")}
                    </span>
                  )}
                </div>
                <div className="mt-2 text-xs text-zinc-400 bg-zinc-950 p-2.5 rounded border border-zinc-800/80 font-mono max-h-28 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                  {rule.content}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
