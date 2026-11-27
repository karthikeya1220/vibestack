import type { EnvironmentId, McpServers, SharedAgentConfig } from "@vibestack/schema";
import type { JsonObject } from "./merge";

/** How an adapter writes bundle rules into its environment. */
export type BundleRuleStyle = "managed-block" | "plain" | "mdc";

/**
 * Contract every CLI adapter (OpenCode, Antigravity, Cursor) implements.
 *
 * Adapters are pure descriptions: they name the config files they own, how
 * shared/bundle MCP servers map into each file, and where bundle skills and
 * rules are written. The shared machinery in `sync.ts` performs all reads,
 * deep-merges, and `.bak` backups.
 */
export interface EnvironmentAdapter {
  /** Stable identifier, also used in CLI output and reports. */
  readonly id: EnvironmentId;
  /** Human-readable name for CLI output. */
  readonly label: string;
  /** Repo-relative path of the environment's JSON config file. */
  readonly jsonPath: string;
  /** Repo-relative path of the environment's shared rules file, or `null` if it does not manage one. */
  readonly rulesPath: string | null;
  /**
   * Dot-paths of record fields whose entries replace wholesale on merge, so
   * managed servers never keep stale keys (e.g. `remote` → `local` drops `url`).
   */
  readonly replaceEntryPaths: readonly string[];
  /** Where bundle rules go and how they are formatted. */
  readonly bundleRuleStyle: BundleRuleStyle;
  /** Deep-merge patch adding the given MCP servers to the JSON config file. */
  buildMcpPatch(servers: McpServers): JsonObject;
  /** Full content for the shared rules file, or `null` to skip rules syncing. */
  buildRulesContent(shared: SharedAgentConfig): string | null;
  /** Repo-relative path for a bundle skill with the given slug. */
  skillPath(slug: string): string;
  /** Repo-relative path for a bundle rule with the given slug. */
  bundleRulePath(slug: string): string;
}
