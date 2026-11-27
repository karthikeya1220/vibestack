import { z } from "zod";
import { environmentIdSchema } from "./manifest";

/**
 * Starter manifest for a VibeStack application: the name, semver version, and
 * which MCP servers, skills, rules, and target environments a stack enables.
 *
 * Distinct from `vibeManifestSchema` (the root `vibestack.json` install
 * manifest): this describes an application stack, not a repo sync run.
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
  /** MCP server names that must exist in `vibestack.json` → `mcpServers`. */
  mcps: z.array(z.string().min(1)),
  /** Skill ids, e.g. `.agents/skills/<id>/SKILL.md`. */
  skills: z.array(z.string().min(1)),
  /** Rule file paths, e.g. `AGENTS.md`. */
  rules: z.array(z.string().min(1)),
  /** Target agent environments this stack installs into. */
  env: z.array(environmentIdSchema).min(1),
});
export type Manifest = z.infer<typeof ManifestSchema>;

export * from "./api";
export * from "./manifest";
export * from "./mcp";
