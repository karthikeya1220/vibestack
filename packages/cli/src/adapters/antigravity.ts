import {
  mapMcpServers,
  toAntigravityMcpServer,
  type SharedAgentConfig,
} from "@vibestack/schema";
import type { EnvironmentAdapter } from "../environment";
import type { JsonObject } from "../merge";

/**
 * Antigravity adapter.
 *
 * - `.agents/mcp_config.json`: deep-merged under `mcpServers`.
 * - `.agents/rules/architecture.md`: mirror of the root `AGENTS.md`, synced
 *   through a managed block so user text outside the block survives.
 */
export const antigravityAdapter: EnvironmentAdapter = {
  id: "antigravity",
  label: "Antigravity",
  jsonPath: ".agents/mcp_config.json",
  rulesPath: ".agents/rules/architecture.md",

  buildJsonPatch(shared: SharedAgentConfig): JsonObject {
    return { mcpServers: mapMcpServers(shared.mcpServers, toAntigravityMcpServer) };
  },

  buildRulesContent(shared: SharedAgentConfig): string | null {
    return shared.rules ?? null;
  },
};
