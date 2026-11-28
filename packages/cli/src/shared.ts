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

/** Combines the manifest's MCP servers with the root `AGENTS.md` (or `CLAUDE.md`) rules (when present). */
export async function loadShared(root: string, manifest: VibeManifest): Promise<SharedAgentConfig> {
  let rules = await readTextIfExists(path.resolve(root, "AGENTS.md"));
  if (rules === null) {
    rules = await readTextIfExists(path.resolve(root, "CLAUDE.md"));
  }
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

/** Loads and validates a stack bundle manifest file or remote URL against `ManifestSchema`. */
export async function loadBundle(manifestSource: string): Promise<Manifest> {
  let raw: string | null = null;
  const isUrl = manifestSource.startsWith("http://") || manifestSource.startsWith("https://");

  if (isUrl) {
    let url: URL;
    try {
      url = new URL(manifestSource);
    } catch {
      throw new CliError(`invalid manifest URL: ${manifestSource}`);
    }

    const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol === "http:" && !isLocal) {
      throw new CliError(
        `remote manifests must use https:// — insecure http:// is only allowed for localhost and 127.0.0.1`,
      );
    }

    let response: Response;
    try {
      response = await fetch(manifestSource);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new CliError(`failed to fetch manifest from ${manifestSource}: ${message}`);
    }

    if (!response.ok) {
      throw new CliError(
        `failed to fetch manifest from ${manifestSource}: HTTP ${response.status} ${response.statusText}`,
      );
    }

    raw = await response.text();
  } else {
    const resolved = path.resolve(manifestSource);
    raw = await readTextIfExists(resolved);
    if (raw === null) {
      throw new CliError(`manifest file not found: ${manifestSource}`);
    }
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new CliError(`${manifestSource} is not valid JSON`);
  }

  const parsed = ManifestSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? issue.path.join(".") : "(root)";
    throw new CliError(`${manifestSource}: ${where}: ${issue?.message ?? "invalid value"}`);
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
  if (
    (await pathExists(path.join(root, "CLAUDE.md"))) ||
    (await pathExists(path.join(root, ".mcp.json"))) ||
    (await pathExists(path.join(root, ".claude")))
  ) {
    found.push("claude");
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
