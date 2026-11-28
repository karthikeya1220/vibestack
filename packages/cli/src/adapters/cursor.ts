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
 * - Rules: Cursor natively executes rules via `.cursor/rules/<slug>.mdc` with
 *   frontmatter globs. Shared root rules are mapped via individual MDC files.
 * - Skills: `.cursor/skills/<slug>/SKILL.md`. Placed in `.cursor/skills/` for
 *   agent portability, allowing Cursor Composer and agent prompts to reference
 *   specialized skill instructions alongside active `.mdc` rules.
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
