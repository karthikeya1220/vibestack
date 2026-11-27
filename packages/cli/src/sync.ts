import path from "node:path";
import type {
  EnvironmentInstallReport,
  EnvironmentStatusReport,
  FileOutcome,
  FileSyncState,
  Manifest,
  ManifestRule,
  SharedAgentConfig,
} from "@vibestack/schema";
import type { EnvironmentAdapter } from "./environment";
import {
  backupFile,
  parseJsonObject,
  readTextIfExists,
  serializeJson,
  writeText,
} from "./io";
import { deepMerge, jsonEqual, type DeepMergeOptions, type JsonObject } from "./merge";

const RULES_BEGIN = "<!-- vibestack:managed:start -->";
const RULES_END = "<!-- vibestack:managed:end -->";

interface RulesSyncOptions {
  /**
   * When set, syncs a single named managed block
   * (`<!-- vibestack:managed:<slug>:start -->`) instead of mirroring the
   * whole file, appending the block when absent and preserving all other
   * content.
   */
  slug?: string;
}

/**
 * Deep-merges `patch` into a JSON config file.
 *
 * Never overwrites the whole file: existing user keys are preserved, entries
 * under `options.replaceEntryPaths` are replaced wholesale (so managed servers
 * never keep stale keys), an unchanged file is left untouched, and a modified
 * file is backed up to `<file>.bak` first.
 */
export async function mergeJsonConfig(
  root: string,
  relativePath: string,
  patch: JsonObject,
  options: DeepMergeOptions = {},
): Promise<FileOutcome> {
  const absolutePath = path.resolve(root, relativePath);
  const existing = await readTextIfExists(absolutePath);

  if (existing === null) {
    await writeText(absolutePath, serializeJson(patch));
    return { path: relativePath, outcome: "created" };
  }

  const current = parseJsonObject(existing, relativePath);
  const merged = deepMerge(current, patch, options);
  if (jsonEqual(current, merged)) {
    return { path: relativePath, outcome: "unchanged" };
  }

  const backupPath = await backupFile(absolutePath);
  await writeText(absolutePath, serializeJson(merged));
  return { path: relativePath, outcome: "updated", backupPath: path.basename(backupPath) };
}

/**
 * Syncs Markdown rules content without losing user text.
 *
 * Mirror mode (no `slug`): the whole target file tracks canonical content —
 * missing files are created, identical files untouched, files with the fixed
 * managed markers are spliced, and differing unmarked files are backed up to
 * `<file>.bak` before replacement.
 *
 * Block mode (`slug`): only the named block is written; everything outside it
 * is preserved, the block is appended when absent, and modifications back up
 * to `<file>.bak` first.
 */
export async function syncRulesFile(
  root: string,
  relativePath: string,
  content: string,
  options: RulesSyncOptions = {},
): Promise<FileOutcome> {
  const slug = options.slug;
  const begin = slug !== undefined ? `<!-- vibestack:managed:${slug}:start -->` : RULES_BEGIN;
  const end = slug !== undefined ? `<!-- vibestack:managed:${slug}:end -->` : RULES_END;
  const block = `${begin}\n${content.trimEnd()}\n${end}`;
  const absolutePath = path.resolve(root, relativePath);
  const existing = await readTextIfExists(absolutePath);

  if (existing === null) {
    await writeText(absolutePath, slug !== undefined ? `${block}\n` : content);
    return { path: relativePath, outcome: "created" };
  }

  const beginIndex = existing.indexOf(begin);
  const endIndex = existing.indexOf(end);
  let next: string;
  if (beginIndex !== -1 && endIndex !== -1 && endIndex > beginIndex) {
    next = `${existing.slice(0, beginIndex)}${block}${existing.slice(endIndex + end.length)}`;
  } else if (slug === undefined && existing === content) {
    return { path: relativePath, outcome: "unchanged" };
  } else if (slug === undefined) {
    next = `${block}\n`;
  } else if (existing === "") {
    next = `${block}\n`;
  } else {
    const separator = existing.endsWith("\n") ? "\n" : "\n\n";
    next = `${existing}${separator}${block}\n`;
  }

  if (existing === next) {
    return { path: relativePath, outcome: "unchanged" };
  }

  const backupPath = await backupFile(absolutePath);
  await writeText(absolutePath, next);
  return { path: relativePath, outcome: "updated", backupPath: path.basename(backupPath) };
}

/**
 * Writes a file fully owned by a bundle (skills, per-slug rules, `.mdc`).
 * Missing files are created, identical files untouched, and differing files
 * are backed up to `<file>.bak` before replacement.
 */
export async function syncOwnedFile(
  root: string,
  relativePath: string,
  content: string,
): Promise<FileOutcome> {
  const absolutePath = path.resolve(root, relativePath);
  const existing = await readTextIfExists(absolutePath);

  if (existing === null) {
    await writeText(absolutePath, content);
    return { path: relativePath, outcome: "created" };
  }
  if (existing === content) {
    return { path: relativePath, outcome: "unchanged" };
  }

  const backupPath = await backupFile(absolutePath);
  await writeText(absolutePath, content);
  return { path: relativePath, outcome: "updated", backupPath: path.basename(backupPath) };
}

const ENV_KEY_LINE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/;

/**
 * Appends missing keys from `env` (key -> description) to `.env.example`.
 *
 * Existing keys are never overwritten or duplicated. Returns `null` when there
 * is nothing to do (no env vars, or a complete file). A modified file is
 * backed up to `.env.example.bak` first.
 */
export async function appendEnvExample(
  root: string,
  env: Record<string, string>,
): Promise<FileOutcome | null> {
  const entries = Object.entries(env);
  if (entries.length === 0) return null;

  const relativePath = ".env.example";
  const absolutePath = path.resolve(root, relativePath);
  const existing = await readTextIfExists(absolutePath);

  const existingKeys = new Set<string>();
  if (existing !== null) {
    for (const line of existing.split("\n")) {
      const match = line.match(ENV_KEY_LINE);
      if (match?.[1] !== undefined) existingKeys.add(match[1]);
    }
  }

  const missing = entries.filter(([key]) => !existingKeys.has(key));
  if (missing.length === 0) {
    return existing === null ? null : { path: relativePath, outcome: "unchanged" };
  }

  const block = missing
    .map(([key, description]) =>
      description.trim() !== "" ? `# ${description}\n${key}=\n` : `${key}=\n`,
    )
    .join("");

  if (existing === null || existing === "") {
    await writeText(absolutePath, block);
    return { path: relativePath, outcome: "created" };
  }

  const separator = existing.endsWith("\n") ? "\n" : "\n\n";
  const backupPath = await backupFile(absolutePath);
  await writeText(absolutePath, `${existing}${separator}${block}`);
  return { path: relativePath, outcome: "updated", backupPath: path.basename(backupPath) };
}

/** Renders a manifest rule as a Cursor `.mdc` file with frontmatter. */
export function renderMdcRule(rule: ManifestRule): string {
  const frontmatter =
    rule.globs !== undefined && rule.globs.length > 0
      ? `---\ndescription: ${rule.slug}\nglobs: ${rule.globs.join(",")}\nalwaysApply: false\n---\n\n`
      : `---\ndescription: ${rule.slug}\nalwaysApply: true\n---\n\n`;
  return `${frontmatter}${rule.content}`;
}

/** Installs the shared config into one environment (JSON merge + rules sync). */
export async function installEnvironment(
  root: string,
  adapter: EnvironmentAdapter,
  shared: SharedAgentConfig,
): Promise<EnvironmentInstallReport> {
  const files: FileOutcome[] = [
    await mergeJsonConfig(root, adapter.jsonPath, adapter.buildMcpPatch(shared.mcpServers), {
      replaceEntryPaths: adapter.replaceEntryPaths,
    }),
  ];

  const rules = adapter.buildRulesContent(shared);
  if (adapter.rulesPath !== null && rules !== null) {
    files.push(await syncRulesFile(root, adapter.rulesPath, rules));
  }

  return { environment: adapter.id, files };
}

/** Installs a stack bundle (MCPs, skills, rules, `.env.example`) into one environment. */
export async function installBundle(
  root: string,
  adapter: EnvironmentAdapter,
  bundle: Manifest,
): Promise<EnvironmentInstallReport> {
  const files: FileOutcome[] = [
    await mergeJsonConfig(root, adapter.jsonPath, adapter.buildMcpPatch(bundle.mcps), {
      replaceEntryPaths: adapter.replaceEntryPaths,
    }),
  ];

  for (const skill of bundle.skills) {
    files.push(await syncOwnedFile(root, adapter.skillPath(skill.slug), skill.content));
  }

  for (const rule of bundle.rules) {
    const target = adapter.bundleRulePath(rule.slug);
    if (adapter.bundleRuleStyle === "managed-block") {
      files.push(await syncRulesFile(root, target, rule.content, { slug: rule.slug }));
    } else if (adapter.bundleRuleStyle === "mdc") {
      files.push(await syncOwnedFile(root, target, renderMdcRule(rule)));
    } else {
      files.push(await syncOwnedFile(root, target, rule.content));
    }
  }

  const envOutcome = await appendEnvExample(root, bundle.env);
  if (envOutcome !== null) files.push(envOutcome);

  return { environment: adapter.id, files };
}

/** Reports whether each of an environment's config files exists and is in sync. */
export async function inspectEnvironment(
  root: string,
  adapter: EnvironmentAdapter,
  shared: SharedAgentConfig,
): Promise<EnvironmentStatusReport> {
  const options: DeepMergeOptions = { replaceEntryPaths: adapter.replaceEntryPaths };
  const files: FileSyncState[] = [];

  const jsonPath = path.resolve(root, adapter.jsonPath);
  const jsonText = await readTextIfExists(jsonPath);
  if (jsonText === null) {
    files.push({ path: adapter.jsonPath, exists: false, inSync: false });
  } else {
    const current = parseJsonObject(jsonText, adapter.jsonPath);
    const merged = deepMerge(current, adapter.buildMcpPatch(shared.mcpServers), options);
    files.push({ path: adapter.jsonPath, exists: true, inSync: jsonEqual(current, merged) });
  }

  if (adapter.rulesPath !== null) {
    const rules = adapter.buildRulesContent(shared);
    const rulesPath = path.resolve(root, adapter.rulesPath);
    const rulesText = await readTextIfExists(rulesPath);
    if (rulesText === null || rules === null) {
      files.push({ path: adapter.rulesPath, exists: rulesText !== null, inSync: false });
    } else {
      const begin = rulesText.indexOf(RULES_BEGIN);
      const end = rulesText.indexOf(RULES_END);
      const managed =
        begin !== -1 && end !== -1 && end > begin
          ? rulesText.slice(begin + RULES_BEGIN.length, end).trim() === rules.trim()
          : rulesText === rules;
      files.push({ path: adapter.rulesPath, exists: true, inSync: managed });
    }
  }

  return { environment: adapter.id, files };
}
