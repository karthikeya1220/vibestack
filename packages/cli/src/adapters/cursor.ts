import {
  mapMcpServers,
  toCursorMcpServer,
  type McpServers,
  type SharedAgentConfig,
} from "@vibestack/schema";
import type { EnvironmentAdapter } from "../environment";
import type { JsonObject } from "../merge";

/**
 * Cursor adapter.
 *
 * - `.cursor/mcp.json`: deep-merged under `mcpServers`; server entries replace
 *   wholesale so transport switches leave no stale keys.
 * - Cursor has no shared rules file in this repo, so shared rules syncing is
 *   skipped; bundle rules become `.cursor/rules/<slug>.mdc` with frontmatter.
 * - Skills: `.cursor/skills/<slug>/SKILL.md`.
 */
export const cursorAdapter: EnvironmentAdapter = {
  id: "cursor",
  label: "Cursor",
  jsonPath: ".cursor/mcp.json",
  rulesPath: null,
  replaceEntryPaths: ["mcpServers"],
  bundleRuleStyle: "mdc",

  buildMcpPatch(servers: McpServers): JsonObject {
    return { mcpServers: mapMcpServers(servers, toCursorMcpServer) };
  },

  buildRulesContent(): string | null {
    return null;
  },

  skillPath(slug: string): string {
    return `.cursor/skills/${slug}/SKILL.md`;
  },

  bundleRulePath(slug: string): string {
    return `.cursor/rules/${slug}.mdc`;
  },
};
