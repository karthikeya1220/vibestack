import { mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runCli } from "./main";

let logs: string[];
let savedExitCode: typeof process.exitCode;

beforeEach(() => {
  logs = [];
  savedExitCode = process.exitCode;
  process.exitCode = undefined;
  vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => {
    logs.push(args.join(" "));
  });
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    logs.push(args.join(" "));
  });
});

afterEach(() => {
  process.exitCode = savedExitCode;
  vi.restoreAllMocks();
});

function output(): string {
  return logs.join("\n");
}

function resetOutput(): void {
  logs = [];
}

const bundle = {
  name: "Acme Stack",
  slug: "acme-stack",
  version: "2.0.0",
  description: "Example portable stack bundle",
  mcps: {
    context7: {
      type: "local",
      command: "npx",
      args: ["-y", "@upstash/context7-mcp@latest"],
    },
  },
  skills: [
    {
      slug: "ship-it",
      content: "---\nname: Ship It\ndescription: Ship\n---\n\nShip it.\n",
    },
  ],
  rules: [
    {
      slug: "style",
      content: "# Style\n\nUse two spaces.",
      globs: ["*.ts"],
    },
  ],
  env: {
    DATABASE_URL: "Postgres connection string",
    API_KEY: "",
  },
};

async function writeBundle(dir: string, data: unknown = bundle): Promise<string> {
  const file = path.join(dir, "bundle.json");
  await writeFile(file, JSON.stringify(data, null, 2));
  return file;
}

async function tmpDir(prefix: string): Promise<string> {
  return mkdtemp(path.join(os.tmpdir(), prefix));
}

describe("vibe init", () => {
  it("creates a starter vibestack.json defaulting to opencode in a bare directory", async () => {
    const root = await tmpDir("vibestack-init-");

    await runCli(["init", "--root", root]);

    const manifest = JSON.parse(await readFile(path.join(root, "vibestack.json"), "utf8"));
    expect(manifest.name).toBe(path.basename(root));
    expect(manifest.version).toBe("0.1.0");
    expect(manifest.environments).toEqual(["opencode"]);
    expect(manifest.mcpServers).toEqual({});
    expect(output()).toContain("Created");
  });

  it("auto-detects environments from existing directories", async () => {
    const root = await tmpDir("vibestack-init-detect-");
    await mkdir(path.join(root, ".agents"));
    await mkdir(path.join(root, ".cursor"));

    await runCli(["init", "--root", root]);

    const manifest = JSON.parse(await readFile(path.join(root, "vibestack.json"), "utf8"));
    expect(manifest.environments).toEqual(["antigravity", "cursor"]);
  });

  it("leaves an existing vibestack.json untouched", async () => {
    const root = await tmpDir("vibestack-init-existing-");
    const existing = '{\n  "custom": true\n}\n';
    await writeFile(path.join(root, "vibestack.json"), existing);

    await runCli(["init", "--root", root]);

    expect(await readFile(path.join(root, "vibestack.json"), "utf8")).toBe(existing);
    expect(output()).toContain("left untouched");
  });
});

describe("vibe add", () => {
  it("installs a bundle into the specified environment (skills, rules, mcps, env)", async () => {
    const root = await tmpDir("vibestack-add-ag-");
    const manifestFile = await writeBundle(root);
    await writeFile(path.join(root, ".env.example"), "API_KEY=keep-me\nOTHER=1\n");

    await runCli(["add", manifestFile, "--root", root, "--env", "antigravity"]);

    expect(await readFile(path.join(root, ".agents/skills/ship-it/SKILL.md"), "utf8")).toBe(
      bundle.skills[0]?.content,
    );
    expect(await readFile(path.join(root, ".agents/rules/style.md"), "utf8")).toBe(
      bundle.rules[0]?.content,
    );

    const mcpConfig = JSON.parse(await readFile(path.join(root, ".agents/mcp_config.json"), "utf8"));
    expect(mcpConfig.mcpServers.context7).toEqual({
      command: "npx",
      args: ["-y", "@upstash/context7-mcp@latest"],
    });

    const envExample = await readFile(path.join(root, ".env.example"), "utf8");
    expect(envExample).toContain("API_KEY=keep-me");
    expect(envExample).toContain("# Postgres connection string");
    expect(envExample).toContain("DATABASE_URL=");
    expect((envExample.match(/^API_KEY=/gm) ?? []).length).toBe(1);
    expect(output()).toContain("Local MCP command(s) to be configured:");
    expect(output()).toContain("• context7: npx -y @upstash/context7-mcp@latest");
    expect(output()).toContain("Required environment variables");
    expect(output()).toContain("DATABASE_URL — Postgres connection string");

    // Idempotent second run: everything unchanged, no duplicate env keys.
    resetOutput();
    await runCli(["add", manifestFile, "--root", root, "--env", "antigravity"]);
    expect(output()).not.toContain("created");
    expect(output()).not.toContain("updated");
    expect(output()).toContain("unchanged");
    const envAgain = await readFile(path.join(root, ".env.example"), "utf8");
    expect((envAgain.match(/^DATABASE_URL=/gm) ?? []).length).toBe(1);
  });

  it("writes OpenCode bundle rules as a managed block preserving AGENTS.md", async () => {
    const root = await tmpDir("vibestack-add-oc-");
    await writeFile(path.join(root, "AGENTS.md"), "# Guardrails\n\n- keep me\n");
    const manifestFile = await writeBundle(root);

    await runCli(["add", manifestFile, "--root", root, "--env", "opencode"]);

    const agents = await readFile(path.join(root, "AGENTS.md"), "utf8");
    expect(agents).toContain("# Guardrails");
    expect(agents).toContain("- keep me");
    expect(agents).toContain("<!-- vibestack:managed:style:start -->");
    expect(agents).toContain("<!-- vibestack:managed:style:end -->");
    expect(agents).toContain("# Style");
    expect(
      await readFile(path.join(root, ".opencode/skills/ship-it/SKILL.md"), "utf8"),
    ).toBe(bundle.skills[0]?.content);

    const opencode = JSON.parse(await readFile(path.join(root, "opencode.json"), "utf8"));
    expect(opencode.mcp.servers.context7.command).toEqual([
      "npx",
      "-y",
      "@upstash/context7-mcp@latest",
    ]);

    resetOutput();
    await runCli(["add", manifestFile, "--root", root, "--env", "opencode"]);
    expect(output()).not.toContain("updated");
    const agentsAgain = await readFile(path.join(root, "AGENTS.md"), "utf8");
    expect(agentsAgain).toBe(agents);
  });

  it("auto-detects environments when --env is omitted", async () => {
    const root = await tmpDir("vibestack-add-detect-");
    await mkdir(path.join(root, ".cursor"));
    const manifestFile = await writeBundle(root);

    await runCli(["add", manifestFile, "--root", root]);

    expect(
      await readFile(path.join(root, ".cursor/skills/ship-it/SKILL.md"), "utf8"),
    ).toBe(bundle.skills[0]?.content);

    const mdc = await readFile(path.join(root, ".cursor/rules/style.mdc"), "utf8");
    expect(mdc).toContain("description: style");
    expect(mdc).toContain("globs: *.ts");
    expect(mdc).toContain("alwaysApply: false");
    expect(mdc).toContain("# Style");

    const cursorMcp = JSON.parse(await readFile(path.join(root, ".cursor/mcp.json"), "utf8"));
    expect(cursorMcp.mcpServers.context7.command).toBe("npx");
  });

  it("rejects an invalid manifest with a friendly schema error", async () => {
    const root = await tmpDir("vibestack-add-bad-");
    const manifestFile = await writeBundle(root, { ...bundle, slug: "Bad Slug" });

    await expect(runCli(["add", manifestFile, "--root", root])).rejects.toThrow(/slug/);
  });

  it("rejects a missing manifest file and a missing argument", async () => {
    const root = await tmpDir("vibestack-add-missing-");

    await expect(
      runCli(["add", path.join(root, "nope.json"), "--root", root]),
    ).rejects.toThrow(/manifest file not found/);
    await expect(runCli(["add", "--root", root])).rejects.toThrow(/usage: vibe add/);
  });
});

describe("vibe lint", () => {
  it("scores a healthy bundle A/100 and exits 0", async () => {
    const root = await tmpDir("vibestack-lint-pass-");
    const manifestFile = await writeBundle(root);

    await runCli(["lint", manifestFile]);

    expect(output()).toContain('Linting "Acme Stack@2.0.0"');
    expect(output()).toContain("Score: 100/100  Grade: A  PASS");
    expect(process.exitCode ?? 0).toBe(0);
  });

  it("flags an unsafe bundle, prints findings, and exits 1", async () => {
    const root = await tmpDir("vibestack-lint-fail-");
    const manifestFile = await writeBundle(root, {
      ...bundle,
      skills: [{ slug: "leaky", content: "CI token: ghp_abcdefghijklmnopqrstuv1234567890" }],
    });

    await runCli(["lint", manifestFile]);

    expect(output()).toContain("Score: 70/100  Grade: C  FAIL");
    expect(output()).toContain("no-hardcoded-secrets");
    expect(output()).toContain("skills[0].content");
    expect(output()).toContain("Bundle failed production readiness lint.");
    expect(process.exitCode).toBe(1);
  });

  it("requires a manifest file and rejects --strict on lint", async () => {
    await expect(runCli(["lint"])).rejects.toThrow(/usage: vibe lint/);

    const root = await tmpDir("vibestack-lint-strict-");
    const manifestFile = await writeBundle(root);
    await expect(runCli(["lint", manifestFile, "--strict"])).rejects.toThrow(
      /--strict is only supported/,
    );
  });
});

describe("vibe add --strict", () => {
  it("installs a healthy bundle when the lint passes", async () => {
    const root = await tmpDir("vibestack-strict-pass-");
    const manifestFile = await writeBundle(root);

    await runCli(["add", manifestFile, "--root", root, "--env", "antigravity", "--strict"]);

    expect(output()).toContain("Strict lint passed: score 100/100, grade A");
    expect(
      await readFile(path.join(root, ".agents/skills/ship-it/SKILL.md"), "utf8"),
    ).toBe(bundle.skills[0]?.content);
  });

  it("blocks an unsafe manifest before writing any files", async () => {
    const root = await tmpDir("vibestack-strict-block-");
    const manifestFile = await writeBundle(root, {
      ...bundle,
      mcps: {
        remote: { type: "remote", url: "http://insecure.example.com/mcp" },
      },
    });

    await expect(
      runCli(["add", manifestFile, "--root", root, "--env", "antigravity", "--strict"]),
    ).rejects.toThrow(/strict lint failed.*https-only-remote-mcp/);

    expect(output()).not.toContain("Adding bundle");
    expect(await readdir(root)).toEqual(["bundle.json"]);
  });

  it("fetches and installs from a remote manifest URL on localhost/127.0.0.1", async () => {
    const root = await tmpDir("vibestack-remote-url-");
    const server = http.createServer((req, res) => {
      if (req.url === "/stack.json") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(bundle));
      } else {
        res.writeHead(404);
        res.end("Not Found");
      }
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const address = server.address();
    const port = typeof address === "object" && address !== null ? address.port : 0;

    try {
      await runCli([
        "add",
        `http://127.0.0.1:${port}/stack.json`,
        "--root",
        root,
        "--env",
        "antigravity",
        "--strict",
      ]);

      expect(output()).toContain("Strict lint passed: score 100/100, grade A");
      expect(
        await readFile(path.join(root, ".agents/skills/ship-it/SKILL.md"), "utf8"),
      ).toBe(bundle.skills[0]?.content);

      // Verify HTTP 404 is rejected cleanly
      await expect(
        runCli(["add", `http://127.0.0.1:${port}/missing.json`, "--root", root]),
      ).rejects.toThrow(/HTTP 404/);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("rejects plain remote http:// URLs for security", async () => {
    const root = await tmpDir("vibestack-remote-reject-");
    await expect(
      runCli(["add", "http://insecure-cdn.example.com/stack.json", "--root", root]),
    ).rejects.toThrow(/remote manifests must use https:\/\/.*insecure http:\/\/ is only allowed for localhost and 127\.0\.0\.1/);
  });
});

describe("vibe doctor", () => {
  it("passes when all required env vars are set and MCP binaries exist on PATH", async () => {
    const root = await tmpDir("vibestack-doctor-pass-");
    await writeFile(path.join(root, ".env.example"), "DATABASE_URL=\nAPI_KEY=\n");
    await writeFile(
      path.join(root, ".env"),
      "DATABASE_URL=postgresql://user:secretpass@localhost:5432/db\nAPI_KEY=my-super-secret-key-1234\n",
    );
    await writeFile(
      path.join(root, "vibestack.json"),
      JSON.stringify({
        name: "test-doctor",
        version: "0.1.0",
        environments: ["opencode"],
        mcpServers: {
          testServer: {
            type: "local",
            command: "node",
            args: ["--version"],
          },
        },
      }),
    );

    await runCli(["doctor", "--root", root]);

    const out = output();
    expect(out).toContain("vibe doctor");
    expect(out).toContain("DATABASE_URL: SET");
    expect(out).toContain("API_KEY: SET");
    // Ensure secrets are NEVER logged in output
    expect(out).not.toContain("secretpass");
    expect(out).not.toContain("my-super-secret-key-1234");
    expect(out).toContain("testServer: OK");
    expect(out).toContain("All checks passed");
    expect(process.exitCode).toBeUndefined();
  });

  it("checks .env.local and treats set keys as valid", async () => {
    const root = await tmpDir("vibestack-doctor-envlocal-");
    await writeFile(path.join(root, ".env.example"), "SECRET_TOKEN=\n");
    await writeFile(path.join(root, ".env.local"), 'SECRET_TOKEN="very-secret-token"\n');

    await runCli(["doctor", "--root", root]);

    const out = output();
    expect(out).toContain("SECRET_TOKEN: SET");
    expect(out).not.toContain("very-secret-token");
    expect(process.exitCode).toBeUndefined();
  });

  it("fails and exits 1 when required env vars are missing, printing hints and fix instructions", async () => {
    const root = await tmpDir("vibestack-doctor-missing-env-");
    await writeFile(
      path.join(root, ".env.example"),
      "STRIPE_SECRET_KEY=\nUNKNOWN_CUSTOM_KEY=\n",
    );
    await writeFile(
      path.join(root, "vibestack.json"),
      JSON.stringify({
        name: "test-doctor",
        version: "0.1.0",
        environments: ["opencode"],
        mcpServers: {},
        envHints: {
          UNKNOWN_CUSTOM_KEY: "Custom hint for unknown key",
        },
      }),
    );

    await runCli(["doctor", "--root", root]);

    const out = output();
    expect(out).toContain("STRIPE_SECRET_KEY: MISSING");
    expect(out).toContain("Fix: Set STRIPE_SECRET_KEY in .env or .env.local");
    expect(out).toContain("Hint: Get your API key at https://dashboard.stripe.com/apikeys");
    expect(out).toContain("UNKNOWN_CUSTOM_KEY: MISSING");
    expect(out).toContain("Hint: Custom hint for unknown key");
    expect(process.exitCode).toBe(1);
  });

  it("fails and exits 1 when local MCP binary is not found on PATH", async () => {
    const root = await tmpDir("vibestack-doctor-missing-binary-");
    await writeFile(
      path.join(root, "vibestack.json"),
      JSON.stringify({
        name: "test-doctor",
        version: "0.1.0",
        environments: ["opencode"],
        mcpServers: {
          brokenServer: {
            type: "local",
            command: "nonexistent-binary-cli-xyz",
            args: [],
          },
        },
      }),
    );

    await runCli(["doctor", "--root", root]);

    const out = output();
    expect(out).toContain("brokenServer: MISSING");
    expect(out).toContain('command "nonexistent-binary-cli-xyz" not found on PATH');
    expect(process.exitCode).toBe(1);
  });

  it("fails when remote MCP server uses insecure http:// on public hostname", async () => {
    const root = await tmpDir("vibestack-doctor-insecure-remote-");
    await writeFile(
      path.join(root, "vibestack.json"),
      JSON.stringify({
        name: "test-doctor",
        version: "0.1.0",
        environments: ["opencode"],
        mcpServers: {
          insecureRemote: {
            type: "remote",
            url: "http://public-api.remote.com/mcp",
          },
        },
      }),
    );

    await runCli(["doctor", "--root", root]);

    const out = output();
    expect(out).toContain("insecureRemote: INVALID");
    expect(out).toContain("insecure remote URL");
    expect(process.exitCode).toBe(1);
  });
});
