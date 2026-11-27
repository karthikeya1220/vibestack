import {
  mapMcpServers,
  toAntigravityMcpServer,
  type McpServers,
  type SharedAgentConfig,
} from "@vibestack/schema";
import type { EnvironmentAdapter } from "../environment";
import type { JsonObject } from "../merge";

/**
 * Antigravity adapter.
 *
 * - `.agents/mcp_config.json`: deep-merged under `mcpServers`; server entries
 *   replace wholesale so transport switches leave no stale keys.
 * - `.agents/rules/architecture.md`: mirror of the root `AGENTS.md`.
 * - Bundle rules: `.agents/rules/<slug>.md` (file fully owned by the bundle).
 * - Skills: `.agents/skills/<slug>/SKILL.md`.
 */
export const antigravityAdapter: EnvironmentAdapter = {
  id: "antigravity",
  label: "Antigravity",
  jsonPath: ".agents/mcp_config.json",
  rulesPath: ".agents/rules/architecture.md",
  replaceEntryPaths: ["mcpServers"],
  bundleRuleStyle: "plain",

  buildMcpPatch(servers: McpServers): JsonObject {
    return { mcpServers: mapMcpServers(servers, toAntigravityMcpServer) };
  },

  buildRulesContent(shared: SharedAgentConfig): string | null {
    return shared.rules ?? null;
  },

  skillPath(slug: string): string {
    return `.agents/skills/${slug}/SKILL.md`;
  },

  bundleRulePath(slug: string): string {
    return `.agents/rules/${slug}.md`;
  },
};
