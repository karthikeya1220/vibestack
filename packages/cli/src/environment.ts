import type { EnvironmentId, SharedAgentConfig } from "@vibestack/schema";
import type { JsonObject } from "./merge";

/**
 * Contract every CLI adapter (OpenCode, Antigravity, Cursor) implements.
 *
 * Adapters are pure descriptions: they name the config files they own and
 * how the shared agent config maps into each file. The shared machinery in
 * `sync.ts` performs all reads, deep-merges, and `.bak` backups.
 */
export interface EnvironmentAdapter {
  /** Stable identifier, also used in CLI output and reports. */
  readonly id: EnvironmentId;
  /** Human-readable name for CLI output. */
  readonly label: string;
  /** Repo-relative path of the environment's JSON config file. */
  readonly jsonPath: string;
  /** Repo-relative path of the environment's rules file, or `null` if it does not manage one. */
  readonly rulesPath: string | null;
  /** Deep-merge patch for the JSON config file. */
  buildJsonPatch(shared: SharedAgentConfig): JsonObject;
  /** Full content for the rules file, or `null` to skip rules syncing. */
  buildRulesContent(shared: SharedAgentConfig): string | null;
}
