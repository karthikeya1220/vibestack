import path from "node:path";
import { readFile } from "node:fs/promises";
import {
  sharedAgentConfigSchema,
  vibeManifestSchema,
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
