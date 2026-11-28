import {
  mapMcpServers,
  toClaudeMcpServer,
  type McpServers,
  type SharedAgentConfig,
} from "@vibestack/schema";
import type { EnvironmentAdapter } from "../environment";
import type { JsonObject } from "../merge";

/**
 * Claude Code adapter.
 *
 * - `.mcp.json`: deep-merged under `mcpServers`; server entries replace
 *   wholesale so transport switches leave no stale keys.
 * - `CLAUDE.md`: shared engineering rules live here natively; bundle rules are appended
 *   as per-slug managed blocks so existing content survives.
 * - Skills: `.claude/skills/<slug>/SKILL.md`.
 */
export const claudeAdapter: EnvironmentAdapter = {
  id: "claude",
  label: "Claude Code",
  jsonPath: ".mcp.json",
  rulesPath: "CLAUDE.md",
  replaceEntryPaths: ["mcpServers"],
  bundleRuleStyle: "managed-block",

  buildMcpPatch(servers: McpServers): JsonObject {
    return { mcpServers: mapMcpServers(servers, toClaudeMcpServer) };
  },

  buildRulesContent(shared: SharedAgentConfig): string | null {
    return shared.rules ?? null;
  },

  skillPath(slug: string): string {
    return `.claude/skills/${slug}/SKILL.md`;
  },

  bundleRulePath(): string {
    return "CLAUDE.md";
  },
};
