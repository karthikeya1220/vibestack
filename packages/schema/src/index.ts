import { z } from "zod";
import { mcpServersSchema } from "./mcp";

/** One portable skill payload carried by a stack bundle. */
export const manifestSkillSchema = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "skill slug must be lowercase kebab-case"),
  content: z.string().min(1),
});
export type ManifestSkill = z.infer<typeof manifestSkillSchema>;

/** One portable rules payload carried by a stack bundle. */
export const manifestRuleSchema = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "rule slug must be lowercase kebab-case"),
  content: z.string().min(1),
  globs: z.array(z.string()).optional(),
});
export type ManifestRule = z.infer<typeof manifestRuleSchema>;

/**
 * Portable VibeStack application bundle (`vibe add <manifest.json>`).
 *
 * Fully self-contained: MCP servers are inline normalized configs, skills and
 * rules carry their content, and `env` maps required variable names to
 * descriptions used to generate `.env.example`.
 *
 * Distinct from `vibeManifestSchema` (the root `vibestack.json` install
 * manifest), which is unchanged and remains backward-compatible.
 */
export const ManifestSchema = z.object({
  name: z.string().min(1),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "slug must be lowercase kebab-case"),
  version: z
    .string()
    .regex(
      /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/,
      "version must be semver (e.g. 1.2.3 or 1.2.3-beta.1)",
    ),
  description: z.string().min(1),
  /** Inline normalized MCP server configs keyed by server name. */
  mcps: mcpServersSchema,
  skills: z.array(manifestSkillSchema).default([]),
  rules: z.array(manifestRuleSchema).default([]),
  /** Required environment variables: key -> description for `.env.example`. */
  env: z.record(z.string().min(1), z.string()).default({}),
});
export type Manifest = z.infer<typeof ManifestSchema>;

export * from "./api";
export * from "./linter";
export * from "./manifest";
export * from "./mcp";
