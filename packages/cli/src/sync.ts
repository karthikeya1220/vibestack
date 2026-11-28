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
  findBackupFiles,
  parseJsonObject,
  readTextIfExists,
  removeFileIfExists,
  serializeJson,
  writeText,
} from "./io";
import {
  computeSha256,
  readLockfile,
  removeLockfileEntry,
  updateLockfileEntry,
  writeLockfile,
} from "./lockfile";
import { deepMerge, jsonEqual, type DeepMergeOptions, type JsonObject } from "./merge";

const RULES_BEGIN = "<!-- vibestack:managed:start -->";
const RULES_END = "<!-- vibestack:managed:end -->";

export interface SyncExecutionOptions {
  dryRun?: boolean;
  diff?: boolean;
}

interface RulesSyncOptions extends SyncExecutionOptions {
  /**
   * When set, syncs a single named managed block
   * (`<!-- vibestack:managed:<slug>:start -->`) instead of mirroring the
   * whole file, appending the block when absent and preserving all other
   * content.
   */
  slug?: string;
}

/** Generates clean unified diff format */
export function generateUnifiedDiff(filePath: string, oldText: string, newText: string): string {
  const oldLines = oldText ? oldText.split("\n") : [];
  const newLines = newText ? newText.split("\n") : [];
  const lines: string[] = [
    `--- a/${filePath}`,
    `+++ b/${filePath}`,
  ];
  const max = Math.max(oldLines.length, newLines.length);
  for (let i = 0; i < max; i++) {
    const o = oldLines[i];
    const n = newLines[i];
    if (o === n) {
      if (o !== undefined) lines.push(`  ${o}`);
    } else {
      if (o !== undefined) lines.push(`- ${o}`);
      if (n !== undefined) lines.push(`+ ${n}`);
    }
  }
  return lines.join("\n");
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
  syncOptions: SyncExecutionOptions = {},
): Promise<FileOutcome> {
  const absolutePath = path.resolve(root, relativePath);
  const existing = await readTextIfExists(absolutePath);

  if (existing === null) {
    const newContent = serializeJson(patch);
    const diff = syncOptions.diff ? generateUnifiedDiff(relativePath, "", newContent) : undefined;
    if (!syncOptions.dryRun) {
      await writeText(absolutePath, newContent);
    }
    return { path: relativePath, outcome: "created", diff };
  }

  const current = parseJsonObject(existing, relativePath);
  const merged = deepMerge(current, patch, options);
  if (jsonEqual(current, merged)) {
    return { path: relativePath, outcome: "unchanged" };
  }

  const newContent = serializeJson(merged);
  const diff = syncOptions.diff ? generateUnifiedDiff(relativePath, existing, newContent) : undefined;
  let backupPath: string | undefined;

  if (!syncOptions.dryRun) {
    const bp = await backupFile(absolutePath);
    backupPath = path.basename(bp);
    await writeText(absolutePath, newContent);
  }

  return { path: relativePath, outcome: "updated", backupPath, diff };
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
    const newContent = slug !== undefined ? `${block}\n` : content;
    const diff = options.diff ? generateUnifiedDiff(relativePath, "", newContent) : undefined;
    if (!options.dryRun) {
      await writeText(absolutePath, newContent);
    }
    return { path: relativePath, outcome: "created", diff };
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

  const diff = options.diff ? generateUnifiedDiff(relativePath, existing, next) : undefined;
  let backupPath: string | undefined;

  if (!options.dryRun) {
    const bp = await backupFile(absolutePath);
    backupPath = path.basename(bp);
    await writeText(absolutePath, next);
  }

  return { path: relativePath, outcome: "updated", backupPath, diff };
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
  syncOptions: SyncExecutionOptions = {},
): Promise<FileOutcome> {
  const absolutePath = path.resolve(root, relativePath);
  const existing = await readTextIfExists(absolutePath);

  if (existing === null) {
    const diff = syncOptions.diff ? generateUnifiedDiff(relativePath, "", content) : undefined;
    if (!syncOptions.dryRun) {
      await writeText(absolutePath, content);
    }
    return { path: relativePath, outcome: "created", diff };
  }
  if (existing === content) {
    return { path: relativePath, outcome: "unchanged" };
  }

  const diff = syncOptions.diff ? generateUnifiedDiff(relativePath, existing, content) : undefined;
  let backupPath: string | undefined;

  if (!syncOptions.dryRun) {
    const bp = await backupFile(absolutePath);
    backupPath = path.basename(bp);
    await writeText(absolutePath, content);
  }

  return { path: relativePath, outcome: "updated", backupPath, diff };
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
  syncOptions: SyncExecutionOptions = {},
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
    const diff = syncOptions.diff ? generateUnifiedDiff(relativePath, "", block) : undefined;
    if (!syncOptions.dryRun) {
      await writeText(absolutePath, block);
    }
    return { path: relativePath, outcome: "created", diff };
  }

  const separator = existing.endsWith("\n") ? "\n" : "\n\n";
  const next = `${existing}${separator}${block}`;
  const diff = syncOptions.diff ? generateUnifiedDiff(relativePath, existing, next) : undefined;
  let backupPath: string | undefined;

  if (!syncOptions.dryRun) {
    const bp = await backupFile(absolutePath);
    backupPath = path.basename(bp);
    await writeText(absolutePath, next);
  }

  return { path: relativePath, outcome: "updated", backupPath, diff };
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
  syncOptions: SyncExecutionOptions = {},
): Promise<EnvironmentInstallReport> {
  const files: FileOutcome[] = [
    await mergeJsonConfig(
      root,
      adapter.jsonPath,
      adapter.buildMcpPatch(shared.mcpServers),
      { replaceEntryPaths: adapter.replaceEntryPaths },
      syncOptions,
    ),
  ];

  const rules = adapter.buildRulesContent(shared);
  if (adapter.rulesPath !== null && rules !== null) {
    files.push(await syncRulesFile(root, adapter.rulesPath, rules, syncOptions));
  }

  if (!syncOptions.dryRun) {
    const lockfile = (await readLockfile(root)) ?? { lockfileVersion: 1, environments: {} };
    for (const f of files) {
      const text = await readTextIfExists(path.resolve(root, f.path));
      if (text !== null) {
        updateLockfileEntry(lockfile, adapter.id, f.path, {
          hash: computeSha256(text),
          managedBy: "shared",
        });
      }
    }
    await writeLockfile(root, lockfile);
  }

  return { environment: adapter.id, files };
}

/** Installs a stack bundle (MCPs, skills, rules, `.env.example`) into one environment. */
export async function installBundle(
  root: string,
  adapter: EnvironmentAdapter,
  bundle: Manifest,
  syncOptions: SyncExecutionOptions = {},
): Promise<EnvironmentInstallReport> {
  const files: FileOutcome[] = [
    await mergeJsonConfig(
      root,
      adapter.jsonPath,
      adapter.buildMcpPatch(bundle.mcps),
      { replaceEntryPaths: adapter.replaceEntryPaths },
      syncOptions,
    ),
  ];

  for (const skill of bundle.skills) {
    files.push(await syncOwnedFile(root, adapter.skillPath(skill.slug), skill.content, syncOptions));
  }

  for (const rule of bundle.rules) {
    const target = adapter.bundleRulePath(rule.slug);
    if (adapter.bundleRuleStyle === "managed-block") {
      files.push(await syncRulesFile(root, target, rule.content, { slug: rule.slug, ...syncOptions }));
    } else if (adapter.bundleRuleStyle === "mdc") {
      files.push(await syncOwnedFile(root, target, renderMdcRule(rule), syncOptions));
    } else {
      files.push(await syncOwnedFile(root, target, rule.content, syncOptions));
    }
  }

  const envOutcome = await appendEnvExample(root, bundle.env, syncOptions);
  if (envOutcome !== null) files.push(envOutcome);

  if (!syncOptions.dryRun) {
    const lockfile = (await readLockfile(root)) ?? { lockfileVersion: 1, environments: {} };
    for (const f of files) {
      const text = await readTextIfExists(path.resolve(root, f.path));
      if (text !== null) {
        updateLockfileEntry(lockfile, adapter.id, f.path, {
          hash: computeSha256(text),
          managedBy: bundle.slug,
        });
      }
    }
    lockfile.manifest = {
      name: bundle.name,
      slug: bundle.slug,
      version: bundle.version,
      contentHash: computeSha256(serializeJson(bundle as unknown as JsonObject)),
    };
    await writeLockfile(root, lockfile);
  }

  return { environment: adapter.id, files };
}

/** Removes a bundle's managed resources (rules, skills, MCP servers) from an environment. */
export async function removeBundle(
  root: string,
  adapter: EnvironmentAdapter,
  slug: string,
  bundle?: Manifest | null,
  syncOptions: SyncExecutionOptions = {},
): Promise<EnvironmentInstallReport> {
  const files: FileOutcome[] = [];

  // 1. Remove skills
  const skillFile = adapter.skillPath(slug);
  const skillAbs = path.resolve(root, skillFile);
  const skillText = await readTextIfExists(skillAbs);
  if (skillText !== null) {
    const diff = syncOptions.diff ? generateUnifiedDiff(skillFile, skillText, "") : undefined;
    let backupPath: string | undefined;
    if (!syncOptions.dryRun) {
      const bp = await backupFile(skillAbs);
      backupPath = path.basename(bp);
      await removeFileIfExists(skillAbs);
    }
    files.push({ path: skillFile, outcome: "removed", backupPath, diff });
  }

  // 2. Remove rules
  const ruleFile = adapter.bundleRulePath(slug);
  const ruleAbs = path.resolve(root, ruleFile);
  const ruleText = await readTextIfExists(ruleAbs);
  if (ruleText !== null) {
    if (adapter.bundleRuleStyle === "managed-block") {
      const begin = `<!-- vibestack:managed:${slug}:start -->`;
      const end = `<!-- vibestack:managed:${slug}:end -->`;
      const beginIdx = ruleText.indexOf(begin);
      const endIdx = ruleText.indexOf(end);
      if (beginIdx !== -1 && endIdx !== -1 && endIdx > beginIdx) {
        let next = `${ruleText.slice(0, beginIdx)}${ruleText.slice(endIdx + end.length)}`;
        next = next.replace(/\n\n\n+/g, "\n\n").trimEnd();
        if (next.length > 0) next += "\n";

        const diff = syncOptions.diff ? generateUnifiedDiff(ruleFile, ruleText, next) : undefined;
        let backupPath: string | undefined;
        if (!syncOptions.dryRun) {
          const bp = await backupFile(ruleAbs);
          backupPath = path.basename(bp);
          await writeText(ruleAbs, next);
        }
        files.push({ path: ruleFile, outcome: "updated", backupPath, diff });
      }
    } else {
      // mdc or separate file
      const diff = syncOptions.diff ? generateUnifiedDiff(ruleFile, ruleText, "") : undefined;
      let backupPath: string | undefined;
      if (!syncOptions.dryRun) {
        const bp = await backupFile(ruleAbs);
        backupPath = path.basename(bp);
        await removeFileIfExists(ruleAbs);
      }
      files.push({ path: ruleFile, outcome: "removed", backupPath, diff });
    }
  }

  // 3. Remove MCP servers
  const jsonAbs = path.resolve(root, adapter.jsonPath);
  const jsonText = await readTextIfExists(jsonAbs);
  if (jsonText !== null) {
    const json = parseJsonObject(jsonText, adapter.jsonPath);
    let modified = false;
    const mcpKeys = bundle ? Object.keys(bundle.mcps) : [slug];

    if (adapter.id === "opencode") {
      const mcpObj = json["mcp"] as Record<string, unknown> | undefined;
      const servers = mcpObj?.["servers"] as Record<string, unknown> | undefined;
      if (servers) {
        for (const k of mcpKeys) {
          if (k in servers) {
            delete servers[k];
            modified = true;
          }
        }
      }
    } else {
      const servers = json["mcpServers"] as Record<string, unknown> | undefined;
      if (servers) {
        for (const k of mcpKeys) {
          if (k in servers) {
            delete servers[k];
            modified = true;
          }
        }
      }
    }

    if (modified) {
      const nextContent = serializeJson(json);
      const diff = syncOptions.diff
        ? generateUnifiedDiff(adapter.jsonPath, jsonText, nextContent)
        : undefined;
      let backupPath: string | undefined;
      if (!syncOptions.dryRun) {
        const bp = await backupFile(jsonAbs);
        backupPath = path.basename(bp);
        await writeText(jsonAbs, nextContent);
      }
      files.push({ path: adapter.jsonPath, outcome: "updated", backupPath, diff });
    }
  }

  // 4. Update Lockfile
  if (!syncOptions.dryRun) {
    const lockfile = await readLockfile(root);
    if (lockfile) {
      for (const f of files) {
        removeLockfileEntry(lockfile, adapter.id, f.path);
      }
      await writeLockfile(root, lockfile);
    }
  }

  return { environment: adapter.id, files };
}

/** Rolls back all *.bak files found within the root directory */
export async function rollbackBackups(root: string): Promise<FileOutcome[]> {
  const bakFiles = await findBackupFiles(root);
  const outcomes: FileOutcome[] = [];
  const lockfile = await readLockfile(root);

  for (const bakPath of bakFiles) {
    const origPath = bakPath.slice(0, -4);
    const content = await readTextIfExists(bakPath);
    if (content !== null) {
      await writeText(origPath, content);
      await removeFileIfExists(bakPath);
      const relPath = path.relative(root, origPath);
      outcomes.push({ path: relPath, outcome: "restored" });

      if (lockfile) {
        const newHash = computeSha256(content);
        for (const envKey of Object.keys(lockfile.environments)) {
          const envObj = lockfile.environments[envKey];
          if (envObj?.files[relPath]) {
            envObj.files[relPath].hash = newHash;
          }
        }
      }
    }
  }

  if (lockfile && outcomes.length > 0) {
    await writeLockfile(root, lockfile);
  }

  return outcomes;
}

/** Reports whether each of an environment's config files exists and is in sync, checking integrity */
export async function inspectEnvironment(
  root: string,
  adapter: EnvironmentAdapter,
  shared: SharedAgentConfig,
): Promise<EnvironmentStatusReport> {
  const options: DeepMergeOptions = { replaceEntryPaths: adapter.replaceEntryPaths };
  const files: FileSyncState[] = [];
  const lockfile = await readLockfile(root);

  const jsonPath = path.resolve(root, adapter.jsonPath);
  const jsonText = await readTextIfExists(jsonPath);
  if (jsonText === null) {
    files.push({ path: adapter.jsonPath, exists: false, inSync: false });
  } else {
    const current = parseJsonObject(jsonText, adapter.jsonPath);
    const merged = deepMerge(current, adapter.buildMcpPatch(shared.mcpServers), options);
    const inSync = jsonEqual(current, merged);

    let tampered: boolean | undefined = undefined;
    const lockEntry = lockfile?.environments[adapter.id]?.files[adapter.jsonPath];
    if (lockEntry !== undefined) {
      tampered = computeSha256(jsonText) !== lockEntry.hash;
    }

    files.push({
      path: adapter.jsonPath,
      exists: true,
      inSync: tampered ? false : inSync,
      ...(tampered ? { tampered: true } : {}),
    });
  }

  const rules = adapter.buildRulesContent(shared);
  if (adapter.rulesPath !== null && rules !== null) {
    const rulesPath = path.resolve(root, adapter.rulesPath);
    const rulesText = await readTextIfExists(rulesPath);
    if (rulesText === null) {
      files.push({ path: adapter.rulesPath, exists: false, inSync: false });
    } else {
      const begin = rulesText.indexOf(RULES_BEGIN);
      const end = rulesText.indexOf(RULES_END);
      let managed: boolean;
      if (begin !== -1 && end !== -1 && end > begin) {
        managed = rulesText.slice(begin + RULES_BEGIN.length, end).trim() === rules.trim();
      } else {
        const stripped = rulesText
          .replace(
            /<!-- vibestack:managed:[a-z0-9-]+:start -->[\s\S]*?<!-- vibestack:managed:[a-z0-9-]+:end -->/g,
            "",
          )
          .trim();
        managed = stripped === rules.trim();
      }

      let tampered: boolean | undefined = undefined;
      const lockEntry = lockfile?.environments[adapter.id]?.files[adapter.rulesPath];
      if (lockEntry !== undefined) {
        tampered = computeSha256(rulesText) !== lockEntry.hash;
      }

      files.push({
        path: adapter.rulesPath,
        exists: true,
        inSync: tampered ? false : managed,
        ...(tampered ? { tampered: true } : {}),
      });
    }
  }

  return { environment: adapter.id, files };
}
