import path from "node:path";
import { lintManifest } from "@vibestack/linter";
import {
  environmentIdSchema,
  vibeManifestSchema,
  type EnvironmentId,
  type FileOutcome,
  type LintReport,
  type Manifest,
  type VibeManifest,
} from "@vibestack/schema";
import { adapters, getAdapter } from "./adapters";
import { runDoctor } from "./doctor";
import { CliError } from "./errors";
import { readTextIfExists, serializeJson, writeText } from "./io";
import {
  detectEnvironments,
  loadBundle,
  loadManifest,
  loadShared,
  readCliVersion,
  resolveAddEnvironments,
} from "./shared";
import { installBundle, installEnvironment, inspectEnvironment } from "./sync";

interface CliOptions {
  command: string;
  rest: string[];
  root: string;
  env: EnvironmentId | null;
  strict: boolean;
  help: boolean;
  version: boolean;
}

const HELP = `vibe - VibeStack agent environment installer

Usage:
  vibe init [--root <dir>]                          Detect environments and create vibestack.json if missing
  vibe add <file-or-url> [--root <dir>] [--env <id>] [--strict]  Install a stack bundle (MCPs, skills, rules, .env.example)
  vibe lint <file-or-url>                           Score a bundle 0-100 for production readiness (exits 1 when it fails)
  vibe doctor [--root <dir>]                        Check required environment variables and MCP command health
  vibe install [--root <dir>] [--env <id>]          Sync shared config into agent environments
  vibe status  [--root <dir>] [--env <id>]          Report sync state (exits 1 when out of sync)
  vibe --version                                    Print the CLI version
  vibe --help                                       Show this help

Environments: ${Object.keys(adapters).join(", ")}

Source of truth:
  vibestack.json   environments + shared MCP servers
  AGENTS.md        shared engineering rules
`;

function parseArgs(argv: readonly string[]): CliOptions {
  const positionals: string[] = [];
  let root = process.cwd();
  let env: EnvironmentId | null = null;
  let strict = false;
  let help = false;
  let version = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === undefined) continue;

    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--version" || arg === "-v") {
      version = true;
    } else if (arg === "--strict") {
      strict = true;
    } else if (arg === "--root") {
      const value = argv[i + 1];
      if (value === undefined) throw new CliError("--root requires a directory argument");
      root = value;
      i += 1;
    } else if (arg === "--env") {
      const value = argv[i + 1];
      if (value === undefined) throw new CliError("--env requires an environment id");
      const parsed = environmentIdSchema.safeParse(value);
      if (!parsed.success) {
        throw new CliError(
          `unknown environment "${value}" (expected one of: ${Object.keys(adapters).join(", ")})`,
        );
      }
      env = parsed.data;
      i += 1;
    } else if (arg.startsWith("-")) {
      throw new CliError(`unknown option "${arg}" (try --help)`);
    } else {
      positionals.push(arg);
    }
  }

  const command = positionals[0] ?? (help || version ? "help" : "help");
  return { command, rest: positionals.slice(1), root, env, strict, help, version };
}

function expectNoMoreArgs(options: CliOptions, command: string): void {
  const extra = options.rest[0];
  if (extra !== undefined) {
    throw new CliError(`unexpected argument "${extra}" for "${command}" (try --help)`);
  }
}

function printFiles(label: string, files: readonly FileOutcome[]): void {
  for (const file of files) {
    const suffix = file.backupPath !== undefined ? ` (backup: ${file.backupPath})` : "";
    console.log(`  ${label.padEnd(12)} ${file.path} ${file.outcome}${suffix}`);
  }
}

async function runInit(root: string): Promise<void> {
  const manifestPath = path.join(root, "vibestack.json");
  const existing = await readTextIfExists(manifestPath);
  if (existing !== null) {
    console.log(`vibestack.json already exists at ${manifestPath} — left untouched.`);
    return;
  }

  const environments = await detectEnvironments(root);
  const starter = vibeManifestSchema.parse({
    name: path.basename(path.resolve(root)) || "vibestack",
    version: "0.1.0",
    environments,
    mcpServers: {},
  });
  await writeText(manifestPath, serializeJson(starter));

  const detected = environments.length > 0 ? environments.join(", ") : "";
  console.log(`Created ${manifestPath}`);
  console.log(`  name:         ${starter.name}`);
  console.log(`  environments: ${detected}`);
}

/** Formats a lint report as a score line plus a findings table. */
function printLintReport(report: LintReport): void {
  console.log(`Score: ${report.score}/100  Grade: ${report.grade}  ${report.passed ? "PASS" : "FAIL"}`);
  if (report.findings.length === 0) {
    console.log("  no findings");
    return;
  }
  const severityWidth = Math.max(8, ...report.findings.map((f) => f.severity.length));
  const ruleWidth = Math.max(7, ...report.findings.map((f) => f.ruleId.length));
  const pathWidth = Math.max(4, ...report.findings.map((f) => f.path.length));
  for (const finding of report.findings) {
    const penalty = `-${finding.penalty}`.padStart(5);
    console.log(
      `  ${finding.severity.padEnd(severityWidth)}  ${finding.ruleId.padEnd(ruleWidth)}  ${finding.path.padEnd(pathWidth)}  ${penalty}  ${finding.message}`,
    );
  }
}

async function runAdd(
  root: string,
  manifestFile: string,
  env: EnvironmentId | null,
  strict: boolean,
): Promise<void> {
  const bundle: Manifest = await loadBundle(manifestFile);

  // Strict mode lints before any file is touched so a failing bundle aborts cleanly.
  if (strict) {
    const report = lintManifest(bundle);
    if (!report.passed) {
      const summary = report.findings
        .map((finding) => `${finding.ruleId} at ${finding.path}`)
        .join("; ");
      throw new CliError(
        `strict lint failed for ${manifestFile} (score ${report.score}/100, grade ${report.grade}): ${summary}`,
      );
    }
    console.log(`Strict lint passed: score ${report.score}/100, grade ${report.grade}`);
  }

  const environmentIds = await resolveAddEnvironments(root, env);

  console.log(
    `Adding bundle "${bundle.name}@${bundle.version}" to ${environmentIds.length} environment(s):`,
  );
  for (const id of environmentIds) {
    const adapter = getAdapter(id);
    const report = await installBundle(root, adapter, bundle);
    printFiles(adapter.label, report.files);
  }

  const envEntries = Object.entries(bundle.env);
  if (envEntries.length > 0) {
    console.log("\nRequired environment variables (fill these in):");
    for (const [key, description] of envEntries) {
      console.log(`  ${key}${description.trim() !== "" ? ` — ${description}` : ""}`);
    }
  }
}

async function runLint(manifestFile: string): Promise<void> {
  const bundle = await loadBundle(manifestFile);
  const report = lintManifest(bundle);

  console.log(`Linting "${bundle.name}@${bundle.version}"`);
  printLintReport(report);

  if (!report.passed) {
    console.error("\nBundle failed production readiness lint.");
    process.exitCode = 1;
  }
}

async function runInstall(root: string, env: EnvironmentId | null): Promise<void> {
  const manifest = await loadManifest(root);
  const shared = await loadShared(root, manifest);
  const targets = selectEnvironments(manifest, env);

  console.log(`Installing shared config into ${targets.length} environment(s):`);
  for (const adapter of targets) {
    const report = await installEnvironment(root, adapter, shared);
    printFiles(adapter.label, report.files);
  }
}

async function runStatus(root: string, env: EnvironmentId | null): Promise<void> {
  const manifest = await loadManifest(root);
  const shared = await loadShared(root, manifest);
  const targets = selectEnvironments(manifest, env);

  let inSync = true;
  for (const adapter of targets) {
    const report = await inspectEnvironment(root, adapter, shared);
    for (const file of report.files) {
      const state = !file.exists ? "missing" : file.inSync ? "synced" : "modified";
      if (!file.inSync) inSync = false;
      const mark = file.inSync ? "✔" : "✖";
      console.log(`${mark} ${adapter.label.padEnd(12)} ${file.path} ${state}`);
    }
  }

  if (!inSync) {
    console.error("\nOut of sync. Run `vibe install` to converge.");
    process.exitCode = 1;
  }
}

function selectEnvironments(manifest: VibeManifest, env: EnvironmentId | null) {
  if (env !== null) return [getAdapter(env)];
  return manifest.environments.map((id) => getAdapter(id));
}

/** Entry point: parses argv, dispatches a command, and returns an exit code. */
export async function runCli(argv: readonly string[]): Promise<void> {
  const options = parseArgs(argv);

  if (options.version) {
    console.log(await readCliVersion());
    return;
  }
  if (options.help || options.command === "help") {
    console.log(HELP);
    return;
  }

  if (options.strict && options.command !== "add") {
    throw new CliError(`--strict is only supported for "add" (try --help)`);
  }

  switch (options.command) {
    case "init":
      expectNoMoreArgs(options, "init");
      await runInit(options.root);
      return;
    case "add": {
      const manifestFile = options.rest[0];
      if (manifestFile === undefined) {
        throw new CliError("usage: vibe add <manifest-file> [--root <dir>] [--env <id>] [--strict]");
      }
      const extra = options.rest[1];
      if (extra !== undefined) {
        throw new CliError(`unexpected argument "${extra}" for "add" (try --help)`);
      }
      await runAdd(options.root, manifestFile, options.env, options.strict);
      return;
    }
    case "lint": {
      const manifestFile = options.rest[0];
      if (manifestFile === undefined) {
        throw new CliError("usage: vibe lint <manifest-file>");
      }
      const extra = options.rest[1];
      if (extra !== undefined) {
        throw new CliError(`unexpected argument "${extra}" for "lint" (try --help)`);
      }
      await runLint(manifestFile);
      return;
    }
    case "doctor":
      expectNoMoreArgs(options, "doctor");
      await runDoctor(options.root);
      return;
    case "install":
      expectNoMoreArgs(options, "install");
      await runInstall(options.root, options.env);
      return;
    case "status":
      expectNoMoreArgs(options, "status");
      await runStatus(options.root, options.env);
      return;
    default:
      throw new CliError(`unknown command "${options.command}" (try --help)`);
  }
}
