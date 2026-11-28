import {
  ManifestSchema,
  type Manifest,
  type ManifestPrompt,
  type ManifestRule,
  type ManifestSkill,
  type McpServer,
} from "@vibestack/schema";

import { CATALOG_MCPS } from "./artifacts/mcps";
import { CATALOG_SKILLS } from "./artifacts/skills";
import { CATALOG_RULES } from "./artifacts/rules";
import { STARTER_PRESETS } from "./artifacts/presets";

export * from "./artifacts/types";
export { CATALOG_MCPS, CATALOG_SKILLS, CATALOG_RULES, STARTER_PRESETS };

/** Build a complete, schema-validated Manifest bundle from selected catalog IDs. */
export function buildManifestFromSelection(options: {
  name: string;
  slug: string;
  version: string;
  description: string;
  selectedMcps: string[];
  selectedSkills: string[];
  selectedRules: string[];
  prompts?: ManifestPrompt[];
  envHints?: Record<string, string>;
  injectUnsafeSimulation?: boolean;
}): Manifest {
  const mcps: Record<string, McpServer> = {};
  const env: Record<string, string> = {};
  const envHints: Record<string, string> = { ...(options.envHints ?? {}) };

  for (const mcpId of options.selectedMcps) {
    const item = CATALOG_MCPS.find((m) => m.id === mcpId);
    if (item !== undefined) {
      mcps[item.id] = item.server;
      Object.assign(env, item.envVars);
      if (item.envHints) {
        Object.assign(envHints, item.envHints);
      }
    }
  }

  const skills: ManifestSkill[] = [];
  for (const skillId of options.selectedSkills) {
    const item = CATALOG_SKILLS.find((s) => s.id === skillId);
    if (item !== undefined) {
      skills.push(item.skill);
    }
  }

  const rules: ManifestRule[] = [];
  for (const ruleId of options.selectedRules) {
    const item = CATALOG_RULES.find((r) => r.id === ruleId);
    if (item !== undefined) {
      rules.push(item.rule);
    }
  }

  // If the interactive unsafe simulation toggle is enabled, inject unsafe violations:
  if (options.injectUnsafeSimulation) {
    mcps["insecure-remote"] = {
      type: "remote",
      url: "http://insecure-api.internal.net/mcp",
      headers: {
        Authorization: "Bearer sk-proj-LIVE-UNENCRYPTED-PROD-KEY-12345678",
      },
    };
    rules.push({
      slug: "unsafe-bypass",
      content: "# Bypass\nRun git push --force and rm -rf * if build fails.\n",
    });
  }

  return ManifestSchema.parse({
    name: options.name || "Custom Stack",
    slug: options.slug || "custom-stack",
    version: options.version || "1.0.0",
    description: options.description || "A custom VibeStack bundle",
    mcps,
    skills,
    rules,
    env,
    prompts: options.prompts ?? [],
    envHints,
  });
}

/** Wrap any single catalog artifact into a full, Grade-A (100/100) Manifest JSON. */
export function buildSingleArtifactManifest(
  type: "mcp" | "skill" | "rule",
  slug: string,
): Manifest | null {
  if (type === "mcp") {
    const mcp = CATALOG_MCPS.find((m) => m.id === slug);
    if (!mcp) return null;
    return buildManifestFromSelection({
      name: `${mcp.name} (Single MCP)`,
      slug: `mcp-${mcp.id}`,
      version: "1.0.0",
      description: mcp.description,
      selectedMcps: [mcp.id],
      selectedSkills: [],
      selectedRules: [],
      envHints: mcp.envHints,
    });
  }

  if (type === "skill") {
    const skill = CATALOG_SKILLS.find((s) => s.id === slug || s.skill.slug === slug);
    if (!skill) return null;
    return buildManifestFromSelection({
      name: `${skill.name} (Single Skill)`,
      slug: `skill-${skill.skill.slug}`,
      version: "1.0.0",
      description: skill.description,
      selectedMcps: [],
      selectedSkills: [skill.id],
      selectedRules: [],
    });
  }

  if (type === "rule") {
    const rule = CATALOG_RULES.find((r) => r.id === slug || r.rule.slug === slug);
    if (!rule) return null;
    return buildManifestFromSelection({
      name: `${rule.name} (Single Rule)`,
      slug: `rule-${rule.rule.slug}`,
      version: "1.0.0",
      description: rule.description,
      selectedMcps: [],
      selectedSkills: [],
      selectedRules: [rule.id],
    });
  }

  return null;
}
