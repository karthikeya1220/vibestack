import {
  mapMcpServers,
  toOpenCodeMcpServer,
  type McpServers,
  type SharedAgentConfig,
} from "@vibestack/schema";
import type { EnvironmentAdapter } from "../environment";
import type { JsonObject } from "../merge";

/**
 * OpenCode adapter.
 *
 * - `opencode.json`: deep-merged under `mcp.servers` (V2 shape); server
 *   entries replace wholesale so transport switches leave no stale keys.
 * - `AGENTS.md`: shared rules live here natively; bundle rules are appended
 *   as per-slug managed blocks so existing content survives.
 * - Skills: `.opencode/skills/<slug>/SKILL.md`.
 */
export const opencodeAdapter: EnvironmentAdapter = {
  id: "opencode",
  label: "OpenCode",
  jsonPath: "opencode.json",
  rulesPath: "AGENTS.md",
  replaceEntryPaths: ["mcp.servers"],
  bundleRuleStyle: "managed-block",

  buildMcpPatch(servers: McpServers): JsonObject {
    return { mcp: { servers: mapMcpServers(servers, toOpenCodeMcpServer) } };
  },

  buildRulesContent(shared: SharedAgentConfig): string | null {
    return shared.rules ?? null;
  },

  skillPath(slug: string): string {
    return `.opencode/skills/${slug}/SKILL.md`;
  },

  bundleRulePath(): string {
    return "AGENTS.md";
  },
};
