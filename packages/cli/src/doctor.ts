import { access, constants } from "node:fs/promises";
import path from "node:path";
import {
  doctorOptionsSchema,
  doctorReportSchema,
  type DoctorCheckItem,
  type DoctorReport,
  type McpServer,
  type VibeManifest,
} from "@vibestack/schema";
import { adapters } from "./adapters";
import { parseJsonObject, readTextIfExists } from "./io";
import { loadManifest } from "./shared";

const ENV_KEY_LINE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/;

/** Known default hints for common service keys */
const DEFAULT_ENV_HINTS: Record<string, string> = {
  STRIPE_SECRET_KEY: "Get your API key at https://dashboard.stripe.com/apikeys",
  SENTRY_AUTH_TOKEN: "Create auth token at https://sentry.io/settings/account/api/auth-tokens/",
  FIRECRAWL_API_KEY: "Get your API key at https://www.firecrawl.dev/app/api-keys",
  GITHUB_PERSONAL_ACCESS_TOKEN: "Create personal access token at https://github.com/settings/tokens",
  SUPABASE_ACCESS_TOKEN: "Get token at https://supabase.com/dashboard/account/tokens",
  DATABASE_URL: "Configure database URL from your PostgreSQL provider dashboard",
};

export function parseEnvFile(content: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (match?.[1] !== undefined) {
      let val = match[2]?.trim() ?? "";
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      map.set(match[1], val);
    }
  }
  return map;
}

export async function isCommandOnPath(command: string): Promise<boolean> {
  const binary = command.trim().split(/\s+/)[0] ?? command;
  if (binary.includes("/") || binary.includes("\\")) {
    try {
      await access(binary, constants.X_OK);
      return true;
    } catch {
      return false;
    }
  }
  const pathDirs = (process.env.PATH ?? "").split(path.delimiter);
  for (const dir of pathDirs) {
    if (!dir) continue;
    const fullPath = path.join(dir, binary);
    try {
      await access(fullPath, constants.X_OK);
      return true;
    } catch {
      // continue searching
    }
  }
  return false;
}

export async function runDoctor(rawRoot: string): Promise<DoctorReport> {
  const validatedOptions = doctorOptionsSchema.parse({ root: rawRoot });
  const root = path.resolve(validatedOptions.root);

  const checks: DoctorCheckItem[] = [];

  // 1. Env check: read .env.example
  const examplePath = path.join(root, ".env.example");
  const exampleContent = await readTextIfExists(examplePath);

  // Read vibestack.json for envHints if present
  let envHints: Record<string, string> = { ...DEFAULT_ENV_HINTS };
  let manifest: VibeManifest | null = null;
  try {
    manifest = await loadManifest(root);
    if (manifest.envHints) {
      envHints = { ...envHints, ...manifest.envHints };
    }
  } catch {
    // vibestack.json might not exist yet
  }

  if (exampleContent !== null) {
    const envContent = (await readTextIfExists(path.join(root, ".env"))) ?? "";
    const envLocalContent = (await readTextIfExists(path.join(root, ".env.local"))) ?? "";
    const envVars = parseEnvFile(envContent);
    const envLocalVars = parseEnvFile(envLocalContent);

    const requiredKeys: string[] = [];
    for (const line of exampleContent.split("\n")) {
      const match = line.match(ENV_KEY_LINE);
      if (match?.[1] !== undefined && !requiredKeys.includes(match[1])) {
        requiredKeys.push(match[1]);
      }
    }

    for (const key of requiredKeys) {
      const val = envLocalVars.get(key) ?? envVars.get(key);
      const isSet = typeof val === "string" && val.trim().length > 0;
      const hint = envHints[key];

      if (isSet) {
        checks.push({
          category: "env",
          name: key,
          status: "ok",
          message: "SET",
          hint,
        });
      } else {
        checks.push({
          category: "env",
          name: key,
          status: "missing",
          message: "MISSING",
          hint,
        });
      }
    }
  }

  // 2. MCP check: inspect vibestack.json and environment adapter configs
  const mcpServers: Record<string, McpServer> = {};
  if (manifest) {
    Object.assign(mcpServers, manifest.mcpServers);
  }

  // Also check adapter files if present
  for (const adapter of Object.values(adapters)) {
    const filePath = path.join(root, adapter.jsonPath);
    const text = await readTextIfExists(filePath);
    if (text !== null) {
      try {
        const json = parseJsonObject(text, adapter.jsonPath);
        if (typeof json.mcpServers === "object" && json.mcpServers !== null) {
          for (const [name, s] of Object.entries(json.mcpServers)) {
            if (s && typeof s === "object" && !mcpServers[name]) {
              mcpServers[name] = s as McpServer;
            }
          }
        }
      } catch {
        // ignore parse error here
      }
    }
  }

  for (const [name, server] of Object.entries(mcpServers)) {
    if (server.type === "local") {
      const exists = await isCommandOnPath(server.command);
      if (exists) {
        checks.push({
          category: "mcp-binary",
          name,
          status: "ok",
          message: `command "${server.command}" found on PATH`,
        });
      } else {
        checks.push({
          category: "mcp-binary",
          name,
          status: "missing",
          message: `command "${server.command}" not found on PATH`,
          hint: `Ensure "${server.command}" is installed and available in your environment PATH`,
        });
      }
    } else if (server.type === "remote") {
      try {
        const url = new URL(server.url);
        const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
        if (url.protocol === "https:" || (url.protocol === "http:" && isLocal)) {
          checks.push({
            category: "mcp-remote",
            name,
            status: "ok",
            message: `valid endpoint (${server.url})`,
          });
        } else {
          checks.push({
            category: "mcp-remote",
            name,
            status: "invalid",
            message: `insecure remote URL "${server.url}" (must use https:// or localhost)`,
            hint: "Update remote MCP URL to use https://",
          });
        }
      } catch {
        checks.push({
          category: "mcp-remote",
          name,
          status: "invalid",
          message: `malformed remote URL "${server.url}"`,
          hint: "Ensure the remote MCP URL is a valid full URL",
        });
      }
    }
  }

  const hasFailures = checks.some((c) => c.status !== "ok");
  const report: DoctorReport = doctorReportSchema.parse({
    healthy: !hasFailures,
    checks,
  });

  // 3. Print actionable checklist
  console.log("vibe doctor — Environment & MCP Health Check\n");

  const envChecks = checks.filter((c) => c.category === "env");
  if (envChecks.length > 0) {
    console.log("Environment Variables:");
    for (const c of envChecks) {
      if (c.status === "ok") {
        console.log(`  ✔ ${c.name}: SET`);
      } else {
        console.log(`  ✖ ${c.name}: MISSING`);
        console.log(`    Fix: Set ${c.name} in .env or .env.local`);
        if (c.hint) {
          console.log(`    Hint: ${c.hint}`);
        }
      }
    }
    console.log("");
  }

  const mcpChecks = checks.filter((c) => c.category === "mcp-binary" || c.category === "mcp-remote");
  if (mcpChecks.length > 0) {
    console.log("MCP Servers:");
    for (const c of mcpChecks) {
      if (c.status === "ok") {
        console.log(`  ✔ ${c.name}: OK (${c.message})`);
      } else {
        console.log(`  ✖ ${c.name}: ${c.status.toUpperCase()} (${c.message})`);
        if (c.hint) {
          console.log(`    Fix: ${c.hint}`);
        }
      }
    }
    console.log("");
  }

  if (checks.length === 0) {
    console.log("No .env.example or MCP servers found to check.\n");
  }

  if (hasFailures) {
    const failedCount = checks.filter((c) => c.status !== "ok").length;
    console.error(`Result: ${failedCount} check(s) failed. Fix the issues above and re-run vibe doctor.`);
    process.exitCode = 1;
  } else {
    console.log("Result: All checks passed! Environment is healthy.");
  }

  return report;
}
