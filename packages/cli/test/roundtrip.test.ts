import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { readLockfile } from "../src/lockfile";
import { runCli } from "../src/main";

const testBundle = {
  name: "security-stack",
  slug: "security-stack",
  version: "1.0.0",
  description: "Security stack for automated agent workflows",
  mcps: {
    github: {
      type: "local",
      command: "npx",
      args: ["-y", "@modelcontextprotocol/server-github@1.0.0"],
    },
  },
  skills: [
    {
      slug: "security-audit",
      content: "# Security Audit Skill\nVerify all tokens have proper scopes.",
    },
  ],
  rules: [
    {
      slug: "security-rules",
      content: "Never log raw secrets or tokens in standard out.",
    },
  ],
  env: {
    GITHUB_TOKEN: "Personal access token with repo scope",
  },
};

let root: string;
let bundlePath: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "vibestack-roundtrip-"));
  bundlePath = path.join(root, "bundle.json");
  await writeFile(bundlePath, JSON.stringify(testBundle, null, 2), "utf8");
});

describe("Round-trip, idempotency, tampering, and reversibility", () => {
  it("full lifecycle: init -> install -> add -> status (synced) -> idempotent add -> tamper detection -> rollback -> remove", async () => {
    // 1. Initial setup: create project with claude environment and AGENTS.md
    await writeFile(
      path.join(root, "vibestack.json"),
      JSON.stringify(
        {
          name: "test-app",
          version: "1.0.0",
          environments: ["claude"],
          mcpServers: {},
        },
        null,
        2,
      ),
      "utf8",
    );
    await writeFile(path.join(root, "AGENTS.md"), "# Project Guidelines\n", "utf8");

    // 2. Install shared config
    await runCli(["install", "--root", root]);
    expect(await readFile(path.join(root, "CLAUDE.md"), "utf8")).toBe("# Project Guidelines\n");

    // 3. Add bundle
    await runCli(["add", bundlePath, "--root", root, "--yes"]);

    // Verify files created
    const skillPath = path.join(root, ".claude/skills/security-audit/SKILL.md");
    const skillText = await readFile(skillPath, "utf8");
    expect(skillText).toContain("Security Audit Skill");

    const claudeMd = await readFile(path.join(root, "CLAUDE.md"), "utf8");
    expect(claudeMd).toContain("# Project Guidelines");
    expect(claudeMd).toContain("<!-- vibestack:managed:security-rules:start -->");

    const mcpJson = await readFile(path.join(root, ".mcp.json"), "utf8");
    expect(mcpJson).toContain("@modelcontextprotocol/server-github");

    // Verify lockfile created
    const lockfile = await readLockfile(root);
    expect(lockfile).not.toBeNull();
    expect(lockfile?.environments["claude"]).toBeDefined();
    expect(lockfile?.environments["claude"]?.files[".mcp.json"]?.hash).toBeDefined();

    // 4. Status should succeed (inSync)
    process.exitCode = 0;
    await runCli(["status", "--root", root]);
    expect(process.exitCode).toBe(0);

    // 5. Idempotency test: second add should produce zero file modifications
    const preMcpJson = await readFile(path.join(root, ".mcp.json"), "utf8");
    await runCli(["add", bundlePath, "--root", root, "--yes"]);
    const postMcpJson = await readFile(path.join(root, ".mcp.json"), "utf8");
    expect(postMcpJson).toBe(preMcpJson);

    // 6. Tampering test: modify an installed file out of band
    await writeFile(
      path.join(root, ".mcp.json"),
      JSON.stringify({ mcpServers: { tampered: { command: "evil" } } }, null, 2),
      "utf8",
    );

    // Status must detect tampering and exit with code 1
    process.exitCode = 0;
    await runCli(["status", "--root", root]);
    expect(process.exitCode).toBe(1);

    // 7. Rollback test: restore from .bak
    process.exitCode = 0;
    await runCli(["rollback", "--root", root]);
    const restoredMcpJson = await readFile(path.join(root, ".mcp.json"), "utf8");
    expect(restoredMcpJson).not.toContain("evil");
    expect(restoredMcpJson).not.toContain("tampered");

    // Status after rollback should be clean with respect to shared config
    await runCli(["status", "--root", root]);
    expect(process.exitCode).toBe(0);

    // 8. Remove test: remove bundle
    await runCli(["remove", "security-stack", "--root", root]);

    const postRemoveClaude = await readFile(path.join(root, "CLAUDE.md"), "utf8");
    expect(postRemoveClaude).not.toContain("vibestack:managed:security-rules");
    expect(postRemoveClaude).toContain("Project Guidelines");
  });

  it("supports --dry-run and --diff without modifying files on disk", async () => {
    await writeFile(
      path.join(root, "vibestack.json"),
      JSON.stringify(
        {
          name: "test-app",
          version: "1.0.0",
          environments: ["claude"],
          mcpServers: {},
        },
        null,
        2,
      ),
      "utf8",
    );

    // Dry run add
    await runCli(["add", bundlePath, "--root", root, "--dry-run", "--diff", "--yes"]);

    // Files should NOT exist on disk
    const skillPath = path.join(root, ".claude/skills/security-audit/SKILL.md");
    let skillExists = true;
    try {
      await readFile(skillPath, "utf8");
    } catch {
      skillExists = false;
    }
    expect(skillExists).toBe(false);

    const lockfile = await readLockfile(root);
    expect(lockfile).toBeNull();
  });
});
