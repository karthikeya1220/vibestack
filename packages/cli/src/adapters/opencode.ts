import {
  mapMcpServers,
  toOpenCodeMcpServer,
  type SharedAgentConfig,
} from "@vibestack/schema";
import type { EnvironmentAdapter } from "../environment";
import type { JsonObject } from "../merge";

/**
 * OpenCode adapter.
 *
 * - `opencode.json`: deep-merged under `mcp.servers` (V2 shape).
 * - `AGENTS.md`: the canonical rules file itself; only mirrored back when it
 *   was loaded from elsewhere, so installs are no-ops in a healthy repo.
 */
export const opencodeAdapter: EnvironmentAdapter = {
  id: "opencode",
  label: "OpenCode",
  jsonPath: "opencode.json",
  rulesPath: "AGENTS.md",

  buildJsonPatch(shared: SharedAgentConfig): JsonObject {
    return { mcp: { servers: mapMcpServers(shared.mcpServers, toOpenCodeMcpServer) } };
  },

  buildRulesContent(shared: SharedAgentConfig): string | null {
    return shared.rules ?? null;
  },
};
