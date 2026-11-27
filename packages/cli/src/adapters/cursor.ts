import {
  mapMcpServers,
  toCursorMcpServer,
  type SharedAgentConfig,
} from "@vibestack/schema";
import type { EnvironmentAdapter } from "../environment";
import type { JsonObject } from "../merge";

/**
 * Cursor adapter.
 *
 * - `.cursor/mcp.json`: deep-merged under `mcpServers`.
 * - Cursor has no shared rules file in this repo, so rules syncing is skipped.
 */
export const cursorAdapter: EnvironmentAdapter = {
  id: "cursor",
  label: "Cursor",
  jsonPath: ".cursor/mcp.json",
  rulesPath: null,

  buildJsonPatch(shared: SharedAgentConfig): JsonObject {
    return { mcpServers: mapMcpServers(shared.mcpServers, toCursorMcpServer) };
  },

  buildRulesContent(): string | null {
    return null;
  },
};
