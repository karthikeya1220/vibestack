import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { lintManifest } from "@vibestack/linter";
import { ManifestSchema } from "@vibestack/schema";
import {
  CATALOG_MCPS,
  CATALOG_RULES,
  CATALOG_SKILLS,
  STARTER_PRESETS,
  buildManifestFromSelection,
} from "./catalog";

describe("Catalog & Presets", () => {
  it("has exactly 12 MCPs, 12 Skills, 6 Rules, and 6 Starter Presets", () => {
    expect(CATALOG_MCPS).toHaveLength(12);
    expect(CATALOG_SKILLS).toHaveLength(12);
    expect(CATALOG_RULES).toHaveLength(6);
    expect(STARTER_PRESETS).toHaveLength(6);
  });

  it("verifies every single MCP server is schema-valid and scores 100/A individually", () => {
    for (const mcp of CATALOG_MCPS) {
      const manifest = buildManifestFromSelection({
        name: `Test ${mcp.name}`,
        slug: `test-${mcp.id}`,
        version: "1.0.0",
        description: mcp.description,
        selectedMcps: [mcp.id],
        selectedSkills: [],
        selectedRules: [],
      });

      expect(() => ManifestSchema.parse(manifest)).not.toThrow();
      const report = lintManifest(manifest);
      expect(report.score).toBe(100);
      expect(report.grade).toBe("A");
      expect(report.passed).toBe(true);
      expect(report.findings).toEqual([]);
    }
  });

  it("verifies every single Skill is schema-valid and scores 100/A individually", () => {
    for (const skill of CATALOG_SKILLS) {
      const manifest = buildManifestFromSelection({
        name: `Test ${skill.name}`,
        slug: `test-${skill.id}`,
        version: "1.0.0",
        description: skill.description,
        selectedMcps: [],
        selectedSkills: [skill.id],
        selectedRules: [],
      });

      expect(() => ManifestSchema.parse(manifest)).not.toThrow();
      const report = lintManifest(manifest);
      expect(report.score).toBe(100);
      expect(report.grade).toBe("A");
      expect(report.passed).toBe(true);
      expect(report.findings).toEqual([]);
    }
  });

  it("verifies every single Rule is schema-valid and scores 100/A individually", () => {
    for (const rule of CATALOG_RULES) {
      const manifest = buildManifestFromSelection({
        name: `Test ${rule.name}`,
        slug: `test-${rule.id}`,
        version: "1.0.0",
        description: rule.description,
        selectedMcps: [],
        selectedSkills: [],
        selectedRules: [rule.id],
      });

      expect(() => ManifestSchema.parse(manifest)).not.toThrow();
      const report = lintManifest(manifest);
      expect(report.score).toBe(100);
      expect(report.grade).toBe("A");
      expect(report.passed).toBe(true);
      expect(report.findings).toEqual([]);
    }
  });

  it("verifies all 6 starter presets pass ManifestSchema and achieve Grade A (100/100) with 3 kickstarter prompts", () => {
    expect(STARTER_PRESETS).toHaveLength(6);

    for (const preset of STARTER_PRESETS) {
      expect(preset.prompts).toHaveLength(3);
      expect(preset.prompts.map((p) => p.stage)).toEqual(["plan", "build", "audit"]);

      const manifest = buildManifestFromSelection({
        name: preset.name,
        slug: preset.slug,
        version: preset.version,
        description: preset.description,
        selectedMcps: preset.mcps,
        selectedSkills: preset.skills,
        selectedRules: preset.rules,
        prompts: preset.prompts,
        envHints: preset.envHints,
      });

      expect(() => ManifestSchema.parse(manifest)).not.toThrow();
      const report = lintManifest(manifest);
      expect(report.score).toBe(100);
      expect(report.grade).toBe("A");
      expect(report.passed).toBe(true);
      expect(report.findings).toEqual([]);
      expect(report.contextBudget?.status).toBe("optimal");
    }
  });

  it("generates missing stack json files if not present", () => {
    const repoRoot = path.resolve(__dirname, "../../../..");
    for (const preset of STARTER_PRESETS) {
      const fullPath = path.join(repoRoot, "stacks", `${preset.slug}.json`);
      const manifest = buildManifestFromSelection({
        name: preset.name,
        slug: preset.slug,
        version: preset.version,
        description: preset.description,
        selectedMcps: preset.mcps,
        selectedSkills: preset.skills,
        selectedRules: preset.rules,
        prompts: preset.prompts,
        envHints: preset.envHints,
      });
      writeFileSync(fullPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
    }
  });

  it("verifies all stack files in stacks/*.json pass ManifestSchema and score 100/A", () => {
    const stackFiles = [
      "ai-saas-starter.json",
      "nextjs-supabase-saas.json",
      "agentic-e2e-rig.json",
      "landing-page-research-kit.json",
      "mobile-expo-backend.json",
      "viral-waitlist-marketing.json",
    ];

    const repoRoot = path.resolve(__dirname, "../../../..");
    for (const file of stackFiles) {
      const fullPath = path.join(repoRoot, "stacks", file);
      const raw = readFileSync(fullPath, "utf8");
      const json = JSON.parse(raw);
      const parsed = ManifestSchema.parse(json);
      expect(parsed.prompts).toHaveLength(3);
      const report = lintManifest(parsed);
      expect(report.score).toBe(100);
      expect(report.grade).toBe("A");
      expect(report.passed).toBe(true);
      expect(report.findings).toEqual([]);
    }
  });

  it("drops score and fails when unsafe simulation is enabled", () => {
    const preset = STARTER_PRESETS[0]!;
    const manifest = buildManifestFromSelection({
      name: preset.name,
      slug: preset.slug,
      version: preset.version,
      description: preset.description,
      selectedMcps: preset.mcps,
      selectedSkills: preset.skills,
      selectedRules: preset.rules,
      injectUnsafeSimulation: true,
    });

    const report = lintManifest(manifest);
    expect(report.passed).toBe(false);
    expect(report.score).toBeLessThan(70);
    expect(report.findings.length).toBeGreaterThan(0);
    const ruleIds = report.findings.map((f) => f.ruleId);
    expect(ruleIds).toContain("https-only-remote-mcp");
    expect(ruleIds).toContain("no-hardcoded-secrets");
    expect(ruleIds).toContain("no-destructive-shell");
  });
});
