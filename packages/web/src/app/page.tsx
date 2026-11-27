"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { lintManifest } from "@vibestack/linter";
import type { LintFinding, LintReport } from "@vibestack/schema";
import {
  CATALOG_MCPS,
  CATALOG_RULES,
  CATALOG_SKILLS,
  STARTER_PRESETS,
  buildManifestFromSelection,
  type CatalogItem,
  type Preset,
} from "@/data/catalog";
import type { ImportGitHubResult } from "@/lib/github-importer";

export default function StackComposerPage() {
  const router = useRouter();

  // Preset defaults (default to Full-Stack SaaS)
  const defaultPreset = STARTER_PRESETS[0]!;
  const [name, setName] = useState(defaultPreset.name);
  const [slug, setSlug] = useState(defaultPreset.slug);
  const [version, setVersion] = useState(defaultPreset.version);
  const [description, setDescription] = useState(defaultPreset.description);

  const [selectedMcps, setSelectedMcps] = useState<string[]>(defaultPreset.mcps);
  const [selectedSkills, setSelectedSkills] = useState<string[]>(defaultPreset.skills);
  const [selectedRules, setSelectedRules] = useState<string[]>(defaultPreset.rules);

  // Stack Wizard State
  const [wizardGoal, setWizardGoal] = useState<string>("ai-saas-starter");
  const [wizardIde, setWizardIde] = useState<"opencode" | "antigravity" | "cursor">("opencode");
  const [explainLikeNew, setExplainLikeNew] = useState(false);

  const [simulateUnsafe, setSimulateUnsafe] = useState(false);
  const [inspectItem, setInspectItem] = useState<CatalogItem | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"all" | "mcps" | "skills" | "rules">("all");

  // GitHub Importer State
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importRepoUrl, setImportRepoUrl] = useState("");
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  // Publish to Registry State
  const [publishLoading, setPublishLoading] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  const applyPreset = (preset: Preset) => {
    setName(preset.name);
    setSlug(preset.slug);
    setVersion(preset.version);
    setDescription(preset.description);
    setSelectedMcps(preset.mcps);
    setSelectedSkills(preset.skills);
    setSelectedRules(preset.rules);
    setSimulateUnsafe(false);
    setWizardGoal(preset.id);
  };

  const wizardPreset = STARTER_PRESETS.find((p) => p.id === wizardGoal) ?? STARTER_PRESETS[0]!;
  const wizardCommand = `vibe add http://localhost:3000/api/stacks/${wizardPreset.slug} --env ${wizardIde} --strict`;

  const toggleMcp = (id: string) => {
    setSelectedMcps((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleSkill = (id: string) => {
    setSelectedSkills((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleRule = (id: string) => {
    setSelectedRules((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const activePreset = STARTER_PRESETS.find((p) => p.slug === slug || p.id === wizardGoal);

  // Build manifest from active selections
  const manifest = useMemo(() => {
    return buildManifestFromSelection({
      name,
      slug,
      version,
      description,
      selectedMcps,
      selectedSkills,
      selectedRules,
      prompts: activePreset?.prompts,
      envHints: activePreset?.envHints,
      injectUnsafeSimulation: simulateUnsafe,
    });
  }, [name, slug, version, description, selectedMcps, selectedSkills, selectedRules, activePreset, simulateUnsafe]);

  // Execute linter live
  const lintReport: LintReport = useMemo(() => {
    return lintManifest(manifest);
  }, [manifest]);

  // Generate formatted JSON
  const manifestJson = useMemo(() => {
    return JSON.stringify(manifest, null, 2);
  }, [manifest]);

  // Generate .env.example content
  const envExample = useMemo(() => {
    const entries = Object.entries(manifest.env);
    if (entries.length === 0) {
      return "# No environment variables required for this bundle.";
    }
    return entries
      .map(([key, desc]) => `# ${desc}\n${key}=your_${key.toLowerCase()}_here`)
      .join("\n\n");
  }, [manifest.env]);

  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback
    }
  };

  const downloadManifest = () => {
    const blob = new Blob([manifestJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${manifest.slug || "vibestack"}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Handle GitHub Repo Import
  const handleImportFromGitHub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importRepoUrl.trim()) return;

    setImportLoading(true);
    setImportError(null);
    setImportSuccess(null);

    try {
      const res = await fetch("/api/import/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: importRepoUrl.trim() }),
      });
      const data = (await res.json()) as ImportGitHubResult & { error?: string };

      if (!res.ok || data.error) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      const imported = data.manifest;
      setName(imported.name);
      setSlug(imported.slug);
      setVersion(imported.version);
      setDescription(imported.description);

      // Select any matching MCPs in catalog or keep them selected
      const importedMcpKeys = Object.keys(imported.mcps);
      const matchedMcpIds = CATALOG_MCPS.filter((m) => importedMcpKeys.includes(m.id)).map(
        (m) => m.id,
      );
      if (matchedMcpIds.length > 0) setSelectedMcps(matchedMcpIds);

      // Match skills by slug
      const importedSkillSlugs = imported.skills.map((s) => s.slug);
      const matchedSkillIds = CATALOG_SKILLS.filter((s) =>
        importedSkillSlugs.includes(s.skill.slug),
      ).map((s) => s.id);
      if (matchedSkillIds.length > 0) setSelectedSkills(matchedSkillIds);

      // Match rules by slug
      const importedRuleSlugs = imported.rules.map((r) => r.slug);
      const matchedRuleIds = CATALOG_RULES.filter((r) =>
        importedRuleSlugs.includes(r.rule.slug),
      ).map((r) => r.id);
      if (matchedRuleIds.length > 0) setSelectedRules(matchedRuleIds);

      setImportSuccess(
        `Imported ${data.importedFiles.length} file(s) from ${imported.name} (Grade ${data.report.grade}, Score ${data.report.score}/100)`,
      );
      setTimeout(() => {
        setIsImportModalOpen(false);
        setImportSuccess(null);
      }, 1500);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Failed to import GitHub repository");
    } finally {
      setImportLoading(false);
    }
  };

  // Handle Publish Stack to Registry
  const handlePublishStack = async () => {
    if (!lintReport.passed) {
      setPublishError("Stack must achieve Grade A–C without errors to publish.");
      setTimeout(() => setPublishError(null), 4000);
      return;
    }

    setPublishLoading(true);
    setPublishError(null);

    try {
      const res = await fetch("/api/stacks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(manifest),
      });
      const data = (await res.json()) as { stack?: { slug: string }; error?: string };

      if (!res.ok || data.error) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      if (data.stack?.slug) {
        router.push(`/stacks/${data.stack.slug}`);
      }
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : "Failed to publish stack");
    } finally {
      setPublishLoading(false);
    }
  };

  const gradeStyles = (grade: LintReport["grade"]) => {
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

  const severityBadge = (severity: LintFinding["severity"]) => {
    switch (severity) {
      case "error":
        return "bg-rose-500/10 text-rose-400 border-rose-500/20";
      case "warning":
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      case "info":
      default:
        return "bg-blue-500/10 text-blue-400 border-blue-500/20";
    }
  };

  const contextBudget = lintReport.contextBudget ?? {
    mcpCount: selectedMcps.length,
    status: selectedMcps.length >= 7 ? "overloaded" : selectedMcps.length >= 5 ? "heavy" : "optimal",
    estimatedTokens: selectedMcps.length * 2500,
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

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="border-b border-zinc-800/80 bg-zinc-900/60 backdrop-blur sticky top-0 z-30 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center font-mono font-bold text-emerald-400 text-lg">
            ⚡
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-tight text-white text-base">VibeStack</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700/60 font-mono">
                Web Hub & Composer
              </span>
            </div>
            <p className="text-xs text-zinc-400 hidden sm:block">
              Multi-agent bundle composer with deterministic readiness audit
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/explore"
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300 px-3 py-1.5 rounded-lg bg-emerald-950/20 hover:bg-emerald-950/40 border border-emerald-500/30 transition flex items-center gap-1.5"
          >
            <span>🌐</span> Explore Registry
          </Link>
          <button
            onClick={() => setIsImportModalOpen(true)}
            className="text-xs font-medium text-zinc-200 hover:text-white px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 transition flex items-center gap-1.5"
          >
            <span>🐙</span> Import from GitHub
          </button>
          <span className="text-xs font-mono text-zinc-400 hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Linter v0.1.0 Active
          </span>
        </div>
      </header>

      {/* Main Workbench Layout */}
      <main className="flex-1 max-w-[1700px] w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Goal-Based Stack Wizard Banner */}
        <section className="lg:col-span-12 p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-zinc-900 via-zinc-900/90 to-zinc-950 border border-zinc-800 shadow-2xl space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-zinc-800/80 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl">🎯</span>
                <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  Goal-Based Stack Wizard
                </h1>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Amateur-Proof
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Select what you&apos;re building and your target IDE to generate an instant, 100/100 Grade A production stack.
              </p>
            </div>
            <div className="text-xs font-mono text-zinc-400 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Auto-Configured for Multi-Agent Workflows</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Step 1: What are you building? */}
            <div className="lg:col-span-5 space-y-2.5 flex flex-col justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400 font-mono">
                1. What are you building?
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {STARTER_PRESETS.map((preset) => {
                  const isSelected = wizardGoal === preset.id;
                  return (
                    <button
                      key={preset.id}
                      onClick={() => {
                        setWizardGoal(preset.id);
                        applyPreset(preset);
                      }}
                      className={`text-left p-3 rounded-xl border transition flex flex-col justify-between ${
                        isSelected
                          ? "bg-emerald-950/30 border-emerald-500/50 text-white shadow-md shadow-emerald-950/30"
                          : "bg-zinc-950/60 border-zinc-800/80 hover:border-zinc-700 text-zinc-300"
                      }`}
                    >
                      <div>
                        <div className="font-bold text-xs">{preset.name}</div>
                        <div className="text-[11px] text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                          {preset.description}
                        </div>
                      </div>
                      <div className="mt-2 text-[10px] text-emerald-400 font-mono">
                        {preset.mcps.length} MCPs • Grade A
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Target IDE */}
            <div className="lg:col-span-3 space-y-2.5 flex flex-col justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400 font-mono">
                2. Target IDE
              </div>
              <div className="grid grid-cols-3 lg:grid-cols-1 gap-2 flex-1">
                {(
                  [
                    { id: "opencode", label: "OpenCode", icon: "⚡", desc: "opencode.json" },
                    { id: "antigravity", label: "Antigravity", icon: "🪐", desc: ".agents/mcp_config.json" },
                    { id: "cursor", label: "Cursor", icon: "🖱️", desc: ".cursor/mcp.json" },
                  ] as const
                ).map((ide) => {
                  const isSelected = wizardIde === ide.id;
                  return (
                    <button
                      key={ide.id}
                      onClick={() => setWizardIde(ide.id)}
                      className={`text-left p-3 rounded-xl border transition flex items-center justify-between ${
                        isSelected
                          ? "bg-emerald-950/30 border-emerald-500/50 text-white"
                          : "bg-zinc-950/60 border-zinc-800/80 hover:border-zinc-700 text-zinc-300"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-base">{ide.icon}</span>
                        <div>
                          <div className="font-bold text-xs">{ide.label}</div>
                          <div className="text-[10px] font-mono text-zinc-500">{ide.desc}</div>
                        </div>
                      </div>
                      {isSelected && <span className="text-emerald-400 text-xs font-bold">✔</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Exact 1-Command Install */}
            <div className="lg:col-span-4 p-4 rounded-xl bg-zinc-950 border border-zinc-800 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-400 font-mono">
                  <span>3. 1-Command CLI Install</span>
                  <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                    Strict Ready
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-1">
                  Run this in your project terminal to install <span className="text-white font-medium">{wizardPreset.name}</span> directly into <span className="text-white font-medium capitalize">{wizardIde}</span>.
                </p>
              </div>

              <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800 font-mono text-xs text-emerald-400 break-all leading-relaxed">
                <code>{wizardCommand}</code>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => copyToClipboard(wizardCommand, "wizard-cmd")}
                  className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition flex items-center justify-center gap-1.5"
                >
                  <span>{copiedKey === "wizard-cmd" ? "✔" : "📋"}</span>
                  <span>{copiedKey === "wizard-cmd" ? "Copied Command!" : "Copy Install Command"}</span>
                </button>
                <button
                  onClick={() => applyPreset(wizardPreset)}
                  className="py-2 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs font-medium border border-zinc-700 transition"
                >
                  Apply Preset
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* LEFT COLUMN: Metadata, Presets & Building Blocks (Col 1-7)        */}
        {/* ================================================================= */}
        <section className="lg:col-span-7 flex flex-col gap-6">
          {/* Preset Selector */}
          <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                1-Click Starter Presets
              </h2>
              <span className="text-xs text-zinc-500">Pick a production baseline</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {STARTER_PRESETS.map((preset) => {
                const isActive =
                  name === preset.name &&
                  selectedMcps.length === preset.mcps.length &&
                  selectedSkills.length === preset.skills.length &&
                  selectedRules.length === preset.rules.length;
                return (
                  <button
                    key={preset.id}
                    onClick={() => applyPreset(preset)}
                    className={`text-left p-3 rounded-lg border transition flex flex-col justify-between ${
                      isActive
                        ? "bg-emerald-950/20 border-emerald-500/40 text-emerald-200 shadow-sm"
                        : "bg-zinc-950/50 border-zinc-800 hover:border-zinc-700 text-zinc-300"
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-xs leading-snug">{preset.name}</div>
                      <div className="text-[11px] text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                        {preset.description}
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center gap-1.5 text-[10px] text-zinc-500 font-mono">
                      <span>{preset.mcps.length} MCPs</span>
                      <span>•</span>
                      <span>{preset.skills.length} Skills</span>
                      <span>•</span>
                      <span>{preset.rules.length} Rules</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stack Metadata Card */}
          <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
              Stack Manifest Metadata
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1 font-mono">Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 focus:outline-none focus:border-emerald-500/50"
                  placeholder="e.g. Acme Production Stack"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1 font-mono">Slug (kebab-case)</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
                  className="w-full px-3 py-1.5 text-xs rounded-lg bg-zinc-950 border border-zinc-800 font-mono text-zinc-200 focus:outline-none focus:border-emerald-500/50"
                  placeholder="e.g. acme-prod-stack"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1 font-mono">Version (semver)</label>
                <input
                  type="text"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg bg-zinc-950 border border-zinc-800 font-mono text-zinc-200 focus:outline-none focus:border-emerald-500/50"
                  placeholder="1.0.0"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1 font-mono">Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 focus:outline-none focus:border-emerald-500/50"
                  placeholder="Short overview of stack purpose"
                />
              </div>
            </div>
          </div>

          {/* Catalog Filter Tabs */}
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "all", label: "All Items" },
                  { id: "mcps", label: `MCP Servers (${CATALOG_MCPS.length})` },
                  { id: "skills", label: `Skills (${CATALOG_SKILLS.length})` },
                  { id: "rules", label: `Rules (${CATALOG_RULES.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`text-xs px-3 py-1.5 rounded-lg transition font-medium ${
                    activeTab === tab.id
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="text-xs text-zinc-500 font-mono">
              {selectedMcps.length + selectedSkills.length + selectedRules.length} Selected
            </div>
          </div>

          {/* Catalog Items Sections */}
          <div className="space-y-6">
            {/* Section 1: MCP Servers */}
            {(activeTab === "all" || activeTab === "mcps") && (
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <span>🔌</span> MCP Servers ({CATALOG_MCPS.length})
                  </h3>
                  <span className="text-[11px] text-zinc-500">
                    Standardized Model Context Protocol daemons
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5">
                  {CATALOG_MCPS.map((item) => {
                    const isSelected = selectedMcps.includes(item.id);
                    const envKeys = Object.keys(item.envVars);
                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-xl border transition flex items-start justify-between gap-4 ${
                          isSelected
                            ? "bg-zinc-900/90 border-emerald-500/40"
                            : "bg-zinc-900/40 border-zinc-800/80 hover:border-zinc-700"
                        }`}
                      >
                        <div className="flex items-start gap-3 flex-1">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleMcp(item.id)}
                            className="mt-1 h-4 w-4 rounded border-zinc-700 bg-zinc-950 text-emerald-500 focus:ring-emerald-500/20 focus:ring-offset-0 cursor-pointer"
                          />
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-xs text-zinc-100">{item.name}</span>
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/60">
                                {item.id}
                              </span>
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-800/80 text-zinc-400">
                                {item.server.type}
                              </span>
                            </div>
                            <p className="text-xs text-zinc-400 mt-1">{item.description}</p>

                            {/* Required Env Vars */}
                            {envKeys.length > 0 && (
                              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] text-zinc-500 font-mono">Requires:</span>
                                {envKeys.map((envKey) => (
                                  <span
                                    key={envKey}
                                    className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20"
                                  >
                                    ${`{${envKey}}`}
                                  </span>
                                ))}
                              </div>
                            )}

                            {/* Tags */}
                            <div className="mt-2 flex items-center gap-1 flex-wrap">
                              {item.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-800/50 text-zinc-500"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => setInspectItem(item)}
                          className="text-xs px-2.5 py-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-800 text-zinc-300 border border-zinc-700/50 transition flex items-center gap-1 shrink-0"
                        >
                          <span>🔍</span> Inspect
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Section 2: Agent Skills */}
            {(activeTab === "all" || activeTab === "skills") && (
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-400 flex items-center gap-1.5">
                    <span>🧠</span> Agent Skills ({CATALOG_SKILLS.length})
                  </h3>
                  <span className="text-[11px] text-zinc-500">
                    Portable prompt specifications with SKILL.md frontmatter
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5">
                  {CATALOG_SKILLS.map((item) => {
                    const isSelected = selectedSkills.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-xl border transition flex items-start justify-between gap-4 ${
                          isSelected
                            ? "bg-zinc-900/90 border-blue-500/40"
                            : "bg-zinc-900/40 border-zinc-800/80 hover:border-zinc-700"
                        }`}
                      >
                        <div className="flex items-start gap-3 flex-1">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSkill(item.id)}
                            className="mt-1 h-4 w-4 rounded border-zinc-700 bg-zinc-950 text-blue-500 focus:ring-blue-500/20 focus:ring-offset-0 cursor-pointer"
                          />
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-xs text-zinc-100">{item.name}</span>
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/60">
                                {item.skill.slug}
                              </span>
                            </div>
                            <p className="text-xs text-zinc-400 mt-1">{item.description}</p>
                            <div className="mt-2 flex items-center gap-1 flex-wrap">
                              {item.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-800/50 text-zinc-500"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => setInspectItem(item)}
                          className="text-xs px-2.5 py-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-800 text-zinc-300 border border-zinc-700/50 transition flex items-center gap-1 shrink-0"
                        >
                          <span>🔍</span> Inspect
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Section 3: Engineering Rules */}
            {(activeTab === "all" || activeTab === "rules") && (
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
                    <span>🛡️</span> Engineering Rules ({CATALOG_RULES.length})
                  </h3>
                  <span className="text-[11px] text-zinc-500">
                    Synchronized rules across AGENTS.md and Cursor MDC
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5">
                  {CATALOG_RULES.map((item) => {
                    const isSelected = selectedRules.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-xl border transition flex items-start justify-between gap-4 ${
                          isSelected
                            ? "bg-zinc-900/90 border-purple-500/40"
                            : "bg-zinc-900/40 border-zinc-800/80 hover:border-zinc-700"
                        }`}
                      >
                        <div className="flex items-start gap-3 flex-1">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRule(item.id)}
                            className="mt-1 h-4 w-4 rounded border-zinc-700 bg-zinc-950 text-purple-500 focus:ring-purple-500/20 focus:ring-offset-0 cursor-pointer"
                          />
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-xs text-zinc-100">{item.name}</span>
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/60">
                                {item.rule.slug}
                              </span>
                              {item.rule.globs && (
                                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                                  {item.rule.globs.join(", ")}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-zinc-400 mt-1">{item.description}</p>
                            <div className="mt-2 flex items-center gap-1 flex-wrap">
                              {item.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-800/50 text-zinc-500"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => setInspectItem(item)}
                          className="text-xs px-2.5 py-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-800 text-zinc-300 border border-zinc-700/50 transition flex items-center gap-1 shrink-0"
                        >
                          <span>🔍</span> Inspect
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ================================================================= */}
        {/* RIGHT COLUMN: Live Audit & Bundle Export (Col 8-12)                */}
        {/* ================================================================= */}
        <section className="lg:col-span-5 flex flex-col gap-5">
          {/* Production Readiness Audit Card */}
          <div className="p-4 sm:p-5 rounded-xl bg-zinc-900/90 border border-zinc-800 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                  <span>🔬</span> Production Readiness Audit
                </h2>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Live execution of 7 deterministic rules
                </p>
              </div>

              {/* Status Pill */}
              <div
                className={`text-xs font-bold px-2.5 py-1 rounded-md border font-mono ${
                  lintReport.passed
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                    : "bg-rose-500/10 text-rose-400 border-rose-500/30"
                }`}
              >
                {lintReport.passed ? "✔ PASSED" : "✖ FAILED"}
              </div>
            </div>

            {/* Score & Grade Display */}
            <div className="grid grid-cols-2 gap-3 items-center">
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-center">
                <span className="text-[11px] uppercase tracking-wider text-zinc-500 font-mono block mb-1">
                  Readiness Score
                </span>
                <div className="text-3xl font-black font-mono tracking-tight text-white">
                  {lintReport.score}
                  <span className="text-sm font-normal text-zinc-500">/100</span>
                </div>
              </div>

              <div
                className={`p-3 rounded-xl border text-center font-mono ${gradeStyles(
                  lintReport.grade,
                )}`}
              >
                <span className="text-[11px] uppercase tracking-wider block mb-1 opacity-80">
                  Grade Assigned
                </span>
                <div className="text-3xl font-black tracking-tight">{lintReport.grade}</div>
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

            {/* Simulation Toggle */}
            <div className="p-3 rounded-lg bg-zinc-950/80 border border-zinc-800 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-zinc-200">Simulate Unsafe Config</div>
                <div className="text-[11px] text-zinc-500">
                  Injects plain http://, raw token, and destructive shell
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={simulateUnsafe}
                  onChange={(e) => setSimulateUnsafe(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-600"></div>
              </label>
            </div>

            {/* Itemized Findings Table */}
            <div>
              <div className="flex items-center justify-between text-xs text-zinc-400 mb-2 font-mono">
                <span>Findings ({lintReport.findings.length})</span>
                <button
                  onClick={() => setExplainLikeNew(!explainLikeNew)}
                  className={`text-[11px] px-2 py-0.5 rounded border font-mono transition flex items-center gap-1 ${
                    explainLikeNew
                      ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                      : "bg-zinc-800 text-zinc-400 border-zinc-700 hover:text-zinc-200"
                  }`}
                >
                  <span>💡</span> Explain Like I&apos;m New: {explainLikeNew ? "ON" : "OFF"}
                </button>
              </div>

              {lintReport.findings.length === 0 ? (
                <div className="p-3 rounded-lg bg-emerald-950/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-center gap-2">
                  <span className="text-emerald-400 font-bold">✔</span>
                  <span>All 7 deterministic rules passed. Zero security or transport violations detected.</span>
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {lintReport.findings.map((finding, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800/90 text-xs flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 font-mono">
                          <span
                            className={`text-[10px] px-1.5 py-0.2 rounded border font-semibold uppercase ${severityBadge(
                              finding.severity,
                            )}`}
                          >
                            {finding.severity}
                          </span>
                          <span className="text-zinc-200 font-semibold">{finding.ruleId}</span>
                        </div>
                        <span className="text-zinc-400 font-mono text-[11px]">
                          {finding.penalty > 0 ? `-${finding.penalty} pts` : "info"}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-zinc-400 truncate">
                        path: <span className="text-zinc-300">{finding.path}</span>
                      </div>
                      {explainLikeNew && finding.plainEnglish ? (
                        <div className="p-2 rounded bg-amber-500/10 border border-amber-500/20 text-amber-200 text-xs leading-relaxed">
                          <span className="font-semibold block mb-0.5">Why this matters:</span>
                          {finding.plainEnglish}
                        </div>
                      ) : (
                        <div className="text-zinc-400 text-[11px] leading-relaxed">
                          {finding.message}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Publish to Registry Banner & Action */}
          <div className="p-4 rounded-xl bg-zinc-900/90 border border-zinc-800 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                <span>🌐</span> Publish to VibeStack Registry
              </div>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Get a shareable URL and install via remote CLI command
              </p>
            </div>
            <button
              onClick={handlePublishStack}
              disabled={publishLoading || !lintReport.passed}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition shrink-0 flex items-center gap-1.5 ${
                !lintReport.passed
                  ? "bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-700/50"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/40"
              }`}
            >
              {publishLoading ? (
                <span>Publishing...</span>
              ) : (
                <>
                  <span>🚀</span> Publish Stack
                </>
              )}
            </button>
          </div>
          {publishError && (
            <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs font-mono">
              {publishError}
            </div>
          )}

          {/* First 3 Prompts to Run Card */}
          {manifest.prompts && manifest.prompts.length > 0 && (
            <div className="p-4 rounded-xl bg-gradient-to-b from-zinc-900 to-zinc-950 border border-zinc-800 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-white flex items-center gap-1.5">
                    <span>🚀</span> First 3 Prompts to Run
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Sequenced prompts to paste into your agent after install
                  </p>
                </div>
                <span className="text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded">
                  Plan → Build → Audit
                </span>
              </div>

              <div className="space-y-2">
                {manifest.prompts.map((p, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-zinc-950/90 border border-zinc-800/80 text-xs flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.2 rounded border bg-blue-500/20 text-blue-300 border-blue-500/30">
                        {p.stage}
                      </span>
                      <button
                        onClick={() => copyToClipboard(p.prompt, `composer-prompt-${idx}`)}
                        className="text-[10px] font-mono text-zinc-400 hover:text-white px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 transition"
                      >
                        {copiedKey === `composer-prompt-${idx}` ? "Copied!" : "Copy Prompt"}
                      </button>
                    </div>
                    <div className="font-semibold text-zinc-200 text-xs">{p.title}</div>
                    <div className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">
                      {p.prompt}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CLI Terminal Command Box */}
          <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                <span>💻</span> Install with VibeStack CLI
              </span>
              <span className="text-[10px] font-mono text-zinc-500">Strict mode enabled</span>
            </div>
            <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-between font-mono text-xs text-emerald-400 overflow-x-auto">
              <code>npx @vibestack/cli add ./vibestack.json --strict</code>
              <button
                onClick={() =>
                  copyToClipboard("npx @vibestack/cli add ./vibestack.json --strict", "cli-cmd")
                }
                className="ml-3 px-2 py-1 rounded bg-zinc-800 text-zinc-200 hover:bg-zinc-700 text-[11px] shrink-0 transition"
              >
                {copiedKey === "cli-cmd" ? "Copied!" : "Copy"}
              </button>
            </div>
          </div>

          {/* Export Actions & Previews */}
          <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Bundle Artifacts
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => copyToClipboard(manifestJson, "manifest-json")}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 border border-zinc-700/60 transition flex items-center gap-1"
                >
                  <span>📋</span> {copiedKey === "manifest-json" ? "Copied!" : "Copy JSON"}
                </button>
                <button
                  onClick={downloadManifest}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs text-white font-medium transition flex items-center gap-1 shadow-sm"
                >
                  <span>⬇️</span> Download .json
                </button>
              </div>
            </div>

            {/* Generated .env.example Preview */}
            <div className="rounded-lg bg-zinc-950 border border-zinc-800/80 overflow-hidden">
              <div className="px-3 py-1.5 bg-zinc-900/80 border-b border-zinc-800/80 flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span>.env.example</span>
                <button
                  onClick={() => copyToClipboard(envExample, "env-example")}
                  className="hover:text-zinc-200"
                >
                  {copiedKey === "env-example" ? "Copied!" : "Copy"}
                </button>
              </div>
              <pre className="p-3 text-[11px] font-mono text-zinc-300 max-h-32 overflow-y-auto whitespace-pre leading-relaxed">
                {envExample}
              </pre>
            </div>

            {/* Live JSON Preview */}
            <div className="rounded-lg bg-zinc-950 border border-zinc-800/80 overflow-hidden">
              <div className="px-3 py-1.5 bg-zinc-900/80 border-b border-zinc-800/80 flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span>vibestack.json (preview)</span>
                <span className="text-[10px] text-zinc-500">Valid ManifestSchema</span>
              </div>
              <pre className="p-3 text-[11px] font-mono text-zinc-300 max-h-56 overflow-y-auto whitespace-pre leading-relaxed">
                {manifestJson}
              </pre>
            </div>
          </div>
        </section>
      </main>

      {/* ================================================================= */}
      {/* IMPORT FROM GITHUB MODAL                                          */}
      {/* ================================================================= */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="max-w-lg w-full bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/60">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">🐙</span>
                <div>
                  <h3 className="font-semibold text-sm text-zinc-100">Import from GitHub</h3>
                  <p className="text-[11px] text-zinc-400">
                    Extract SKILL.md, rules, and MCP configs from any repo
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsImportModalOpen(false)}
                className="h-8 w-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center text-sm transition"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleImportFromGitHub} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-mono text-zinc-400 mb-1.5">
                  GitHub Repository URL
                </label>
                <input
                  type="text"
                  value={importRepoUrl}
                  onChange={(e) => setImportRepoUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo"
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 font-mono focus:outline-none focus:border-emerald-500/50"
                  autoFocus
                />
              </div>

              {/* Suggestions */}
              <div className="space-y-1.5">
                <span className="text-[10px] text-zinc-500 uppercase tracking-wider font-mono">
                  Quick Examples:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "https://github.com/upstash/context7-mcp",
                    "https://github.com/modelcontextprotocol/servers",
                  ].map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => setImportRepoUrl(example)}
                      className="text-[11px] px-2 py-0.5 rounded bg-zinc-800/80 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 font-mono transition"
                    >
                      {example.replace("https://github.com/", "")}
                    </button>
                  ))}
                </div>
              </div>

              {/* Status & Errors */}
              {importError && (
                <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs">
                  {importError}
                </div>
              )}
              {importSuccess && (
                <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs">
                  ✔ {importSuccess}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-300 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importLoading || !importRepoUrl.trim()}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white transition flex items-center gap-1.5"
                >
                  {importLoading ? "Fetching Repo..." : "Import Stack"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* INSPECT SLIDE-OVER / MODAL                                        */}
      {/* ================================================================= */}
      {inspectItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="max-w-2xl w-full bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/60">
              <div className="flex items-center gap-2.5">
                <span className="text-base">
                  {inspectItem.category === "mcp"
                    ? "🔌"
                    : inspectItem.category === "skill"
                      ? "🧠"
                      : "🛡️"}
                </span>
                <div>
                  <h3 className="font-semibold text-sm text-zinc-100">{inspectItem.name}</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] font-mono text-zinc-400">{inspectItem.id}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400 uppercase">
                      {inspectItem.category}
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setInspectItem(null)}
                className="h-8 w-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center text-sm transition"
              >
                ✕
              </button>
            </div>

            <div className="p-5 flex-1 overflow-y-auto space-y-4">
              <p className="text-xs text-zinc-300 leading-relaxed">{inspectItem.description}</p>

              <div>
                <span className="text-xs font-mono text-zinc-400 block mb-1.5">Raw Payload:</span>
                <pre className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 font-mono text-xs text-zinc-200 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                  {inspectItem.category === "mcp"
                    ? JSON.stringify(inspectItem.server, null, 2)
                    : inspectItem.category === "skill"
                      ? inspectItem.skill.content
                      : inspectItem.rule.content}
                </pre>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-zinc-800 bg-zinc-950/50 flex justify-end">
              <button
                onClick={() => setInspectItem(null)}
                className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 transition"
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
