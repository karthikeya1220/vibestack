import path from "node:path";
import { access, readFile } from "node:fs/promises";
import {
  ManifestSchema,
  sharedAgentConfigSchema,
  vibeManifestSchema,
  type EnvironmentId,
  type Manifest,
  type SharedAgentConfig,
  type VibeManifest,
} from "@vibestack/schema";
import { CliError } from "./errors";
import { readTextIfExists } from "./io";

/** Loads and validates `<root>/vibestack.json`. */
export async function loadManifest(root: string): Promise<VibeManifest> {
  const manifestPath = path.resolve(root, "vibestack.json");
  const raw = await readTextIfExists(manifestPath);
  if (raw === null) {
    throw new CliError(`missing vibestack.json at ${manifestPath}`);
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new CliError(`vibestack.json is not valid JSON`);
  }

  const parsed = vibeManifestSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? issue.path.join(".") : "(root)";
    throw new CliError(`vibestack.json: ${where}: ${issue?.message ?? "invalid value"}`);
  }
  return parsed.data;
}

/** Combines the manifest's MCP servers with the root `AGENTS.md` rules (when present). */
export async function loadShared(root: string, manifest: VibeManifest): Promise<SharedAgentConfig> {
  const rules = await readTextIfExists(path.resolve(root, "AGENTS.md"));
  const shared = sharedAgentConfigSchema.parse({
    mcpServers: manifest.mcpServers,
    ...(rules !== null ? { rules } : {}),
  });
  return shared;
}

/** Reads this package's version from `package.json` at runtime. */
export async function readCliVersion(): Promise<string> {
  const packageJsonPath = new URL("../package.json", import.meta.url);
  const raw = await readFile(packageJsonPath, "utf8");
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return "unknown";
  }
  if (
    typeof json === "object" &&
    json !== null &&
    "version" in json &&
    typeof json.version === "string"
  ) {
    return json.version;
  }
  return "unknown";
}

/** Loads and validates a stack bundle manifest file against `ManifestSchema`. */
export async function loadBundle(manifestFile: string): Promise<Manifest> {
  const resolved = path.resolve(manifestFile);
  const raw = await readTextIfExists(resolved);
  if (raw === null) {
    throw new CliError(`manifest file not found: ${manifestFile}`);
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new CliError(`${manifestFile} is not valid JSON`);
  }

  const parsed = ManifestSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? issue.path.join(".") : "(root)";
    throw new CliError(`${manifestFile}: ${where}: ${issue?.message ?? "invalid value"}`);
  }
  return parsed.data;
}

async function pathExists(target: string): Promise<boolean> {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

/**
 * Detects target environments from existing directories/config in a repo:
 * `.opencode` or `opencode.json` → OpenCode, `.agents` → Antigravity,
 * `.cursor` → Cursor. Defaults to `["opencode"]` when nothing matches.
 */
export async function detectEnvironments(root: string): Promise<EnvironmentId[]> {
  const found: EnvironmentId[] = [];
  if (
    (await pathExists(path.join(root, "opencode.json"))) ||
    (await pathExists(path.join(root, ".opencode")))
  ) {
    found.push("opencode");
  }
  if (await pathExists(path.join(root, ".agents"))) {
    found.push("antigravity");
  }
  if (await pathExists(path.join(root, ".cursor"))) {
    found.push("cursor");
  }
  return found.length > 0 ? found : ["opencode"];
}

/**
 * Resolves target environments for `vibe add`:
 * explicit `--env`, else `vibestack.json`'s declared environments, else
 * auto-detection (which itself defaults to `["opencode"]`).
 */
export async function resolveAddEnvironments(
  root: string,
  explicit: EnvironmentId | null,
): Promise<EnvironmentId[]> {
  if (explicit !== null) return [explicit];
  if (await pathExists(path.join(root, "vibestack.json"))) {
    return (await loadManifest(root)).environments;
  }
  return detectEnvironments(root);
}
