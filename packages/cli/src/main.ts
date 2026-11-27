import { environmentIdSchema, type EnvironmentId, type VibeManifest } from "@vibestack/schema";
import { adapters, getAdapter } from "./adapters";
import { CliError } from "./errors";
import { loadManifest, loadShared, readCliVersion } from "./shared";
import { installEnvironment, inspectEnvironment } from "./sync";

interface CliOptions {
  command: string;
  root: string;
  env: EnvironmentId | null;
  help: boolean;
  version: boolean;
}

const HELP = `vibe - VibeStack agent environment installer

Usage:
  vibe install [--root <dir>] [--env <id>]   Sync shared config into agent environments
  vibe status  [--root <dir>] [--env <id>]   Report sync state (exits 1 when out of sync)
  vibe --version                             Print the CLI version
  vibe --help                                Show this help

Environments: ${Object.keys(adapters).join(", ")}

Source of truth:
  vibestack.json   environments + shared MCP servers
  AGENTS.md        shared engineering rules
`;

function parseArgs(argv: readonly string[]): CliOptions {
  let command = "";
  let root = process.cwd();
  let env: EnvironmentId | null = null;
  let help = false;
  let version = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === undefined) continue;

    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--version" || arg === "-v") {
      version = true;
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
    } else if (command === "") {
      command = arg;
    } else {
      throw new CliError(`unexpected argument "${arg}" (try --help)`);
    }
  }

  if (command === "" && !help && !version) command = "help";
  return { command, root, env, help, version };
}

async function runInstall(root: string, env: EnvironmentId | null): Promise<void> {
  const manifest = await loadManifest(root);
  const shared = await loadShared(root, manifest);
  const targets = selectEnvironments(manifest, env);

  console.log(`Installing shared config into ${targets.length} environment(s):`);
  for (const adapter of targets) {
    const report = await installEnvironment(root, adapter, shared);
    for (const file of report.files) {
      const suffix = file.backupPath !== undefined ? ` (backup: ${file.backupPath})` : "";
      console.log(`  ${adapter.label.padEnd(12)} ${file.path} ${file.outcome}${suffix}`);
    }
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

  switch (options.command) {
    case "install":
      await runInstall(options.root, options.env);
      return;
    case "status":
      await runStatus(options.root, options.env);
      return;
    default:
      throw new CliError(`unknown command "${options.command}" (try --help)`);
  }
}
