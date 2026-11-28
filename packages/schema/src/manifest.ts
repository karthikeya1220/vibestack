import { z } from "zod";
import { mcpServersSchema } from "./mcp";

/** Identifies a target agent environment that the CLI can install configuration into. */
export const environmentIdSchema = z.enum(["opencode", "antigravity", "cursor", "claude"]);
export type EnvironmentId = z.infer<typeof environmentIdSchema>;

/**
 * Root `vibestack.json` manifest: the single source of truth for which
 * environments to install into and which MCP servers they should share.
 */
export const vibeManifestSchema = z.object({
  name: z.string().min(1),
  version: z.string().min(1).default("0.1.0"),
  environments: z.array(environmentIdSchema).min(1).default(["opencode"]),
  mcpServers: mcpServersSchema.default({}),
  envHints: z.record(z.string().min(1), z.string()).optional(),
});
export type VibeManifest = z.infer<typeof vibeManifestSchema>;

/** Shared agent configuration derived from the manifest plus the root `AGENTS.md` rules file. */
export const sharedAgentConfigSchema = z.object({
  mcpServers: mcpServersSchema,
  rules: z.string().optional(),
});
export type SharedAgentConfig = z.infer<typeof sharedAgentConfigSchema>;
