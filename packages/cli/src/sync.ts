import path from "node:path";
import type {
  EnvironmentInstallReport,
  EnvironmentStatusReport,
  FileOutcome,
  FileSyncState,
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
import { deepMerge, jsonEqual, type JsonObject } from "./merge";

const RULES_BEGIN = "<!-- vibestack:managed:start -->";
const RULES_END = "<!-- vibestack:managed:end -->";

/**
 * Deep-merges `patch` into a JSON config file.
 *
 * Never overwrites the whole file: existing user keys are preserved, an
 * unchanged file is left untouched, and a modified file is backed up to
 * `<file>.bak` first.
 */
export async function mergeJsonConfig(
  root: string,
  relativePath: string,
  patch: JsonObject,
): Promise<FileOutcome> {
  const absolutePath = path.resolve(root, relativePath);
  const existing = await readTextIfExists(absolutePath);

  if (existing === null) {
    await writeText(absolutePath, serializeJson(patch));
    return { path: relativePath, outcome: "created" };
  }

  const current = parseJsonObject(existing, relativePath);
  const merged = deepMerge(current, patch);
  if (jsonEqual(current, merged)) {
    return { path: relativePath, outcome: "unchanged" };
  }

  const backupPath = await backupFile(absolutePath);
  await writeText(absolutePath, serializeJson(merged));
  return { path: relativePath, outcome: "updated", backupPath: path.basename(backupPath) };
}

/**
 * Syncs a Markdown rules file to canonical content without losing user text.
 *
 * - Missing file: created.
 * - Identical content: untouched.
 * - Existing managed block: only the block is replaced; text outside the
 *   markers is preserved.
 * - Differing file without markers: backed up to `<file>.bak`, then replaced
 *   with a managed block so future syncs merge cleanly.
 */
export async function syncRulesFile(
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

  const begin = existing.indexOf(RULES_BEGIN);
  const end = existing.indexOf(RULES_END);
  const block = `${RULES_BEGIN}\n${content.trimEnd()}\n${RULES_END}`;
  let next: string;
  if (begin !== -1 && end !== -1 && end > begin) {
    const before = existing.slice(0, begin);
    const after = existing.slice(end + RULES_END.length);
    next = `${before}${block}${after}`;
  } else if (existing === content) {
    return { path: relativePath, outcome: "unchanged" };
  } else {
    next = `${block}\n`;
  }

  if (existing === next) {
    return { path: relativePath, outcome: "unchanged" };
  }

  const backupPath = await backupFile(absolutePath);
  await writeText(absolutePath, next);
  return { path: relativePath, outcome: "updated", backupPath: path.basename(backupPath) };
}

/** Installs the shared config into one environment (JSON merge + rules sync). */
export async function installEnvironment(
  root: string,
  adapter: EnvironmentAdapter,
  shared: SharedAgentConfig,
): Promise<EnvironmentInstallReport> {
  const files: FileOutcome[] = [
    await mergeJsonConfig(root, adapter.jsonPath, adapter.buildJsonPatch(shared)),
  ];

  const rules = adapter.buildRulesContent(shared);
  if (adapter.rulesPath !== null && rules !== null) {
    files.push(await syncRulesFile(root, adapter.rulesPath, rules));
  }

  return { environment: adapter.id, files };
}

/** Reports whether each of an environment's config files exists and is in sync. */
export async function inspectEnvironment(
  root: string,
  adapter: EnvironmentAdapter,
  shared: SharedAgentConfig,
): Promise<EnvironmentStatusReport> {
  const files: FileSyncState[] = [];

  const jsonPath = path.resolve(root, adapter.jsonPath);
  const jsonText = await readTextIfExists(jsonPath);
  if (jsonText === null) {
    files.push({ path: adapter.jsonPath, exists: false, inSync: false });
  } else {
    const current = parseJsonObject(jsonText, adapter.jsonPath);
    const merged = deepMerge(current, adapter.buildJsonPatch(shared));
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
