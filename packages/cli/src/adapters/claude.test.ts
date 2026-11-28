import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  claudeMcpConfigSchema,
  ManifestSchema,
  type Manifest,
  type SharedAgentConfig,
} from "@vibestack/schema";
import { claudeAdapter } from "./claude";
import { installBundle, installEnvironment, inspectEnvironment } from "../sync";

const shared: SharedAgentConfig = {
  mcpServers: {
    context7: { type: "remote", url: "https://mcp.context7.com/mcp" },
  },
  rules: "# Claude Code Engineering Guidelines\n",
};

const sampleBundle: Manifest = ManifestSchema.parse({
  name: "auth-stack",
  slug: "auth-stack",
  version: "1.0.0",
  description: "Auth stack for agents",
  mcps: {
    supabase: { type: "local", command: "npx", args: ["-y", "@supabase/mcp-server@1.0.0"] },
  },
  rules: [
    {
      slug: "auth-rules",
      content: "Never log raw passwords or session tokens.",
    },
  ],
  skills: [
    {
      slug: "auth-helper",
      content: "# Auth Helper Skill\nValidate JWTs before processing requests.",
    },
  ],
  env: {
    SUPABASE_URL: "Supabase project URL",
  },
});

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "vibestack-claude-"));
});

describe("claudeAdapter", () => {
  it("implements the expected adapter metadata", () => {
    expect(claudeAdapter.id).toBe("claude");
    expect(claudeAdapter.jsonPath).toBe(".mcp.json");
    expect(claudeAdapter.rulesPath).toBe("CLAUDE.md");
    expect(claudeAdapter.bundleRuleStyle).toBe("managed-block");
    expect(claudeAdapter.skillPath("test-skill")).toBe(".claude/skills/test-skill/SKILL.md");
  });

  it("creates .mcp.json and CLAUDE.md in a bare temp directory", async () => {
    const report = await installEnvironment(root, claudeAdapter, shared);

    expect(report.environment).toBe("claude");
    expect(report.files.map((f) => [f.path, f.outcome])).toEqual([
      [".mcp.json", "created"],
      ["CLAUDE.md", "created"],
    ]);

    const rawJson = await readFile(path.join(root, ".mcp.json"), "utf8");
    const parsed = claudeMcpConfigSchema.parse(JSON.parse(rawJson));
    expect(parsed.mcpServers["context7"]).toEqual({
      type: "http",
      url: "https://mcp.context7.com/mcp",
    });

    const claudeMd = await readFile(path.join(root, "CLAUDE.md"), "utf8");
    expect(claudeMd).toBe(shared.rules);
  });

  it("preserves user keys, backs up, and is idempotent", async () => {
    await writeFile(
      path.join(root, ".mcp.json"),
      JSON.stringify(
        {
          mcpServers: {
            custom: { command: "node", args: ["custom.js"] },
          },
        },
        null,
        2,
      ),
    );
    await writeFile(path.join(root, "CLAUDE.md"), "# User Rules\n");

    const first = await installEnvironment(root, claudeAdapter, shared);
    expect(first.files[0]?.outcome).toBe("updated");
    expect(first.files[0]?.backupPath).toBe(".mcp.json.bak");
    expect(first.files[1]?.outcome).toBe("updated");
    expect(first.files[1]?.backupPath).toBe("CLAUDE.md.bak");

    const mergedJson = JSON.parse(await readFile(path.join(root, ".mcp.json"), "utf8"));
    expect(mergedJson.mcpServers["custom"]).toEqual({ command: "node", args: ["custom.js"] });
    expect(mergedJson.mcpServers["context7"]).toEqual({
      type: "http",
      url: "https://mcp.context7.com/mcp",
    });

    const second = await installEnvironment(root, claudeAdapter, shared);
    expect(second.files.map((f) => f.outcome)).toEqual(["unchanged", "unchanged"]);
  });

  it("installs bundle with skills, rules, and local MCP", async () => {
    const report = await installBundle(root, claudeAdapter, sampleBundle);
    expect(report.files.map((f) => f.path)).toContain(".claude/skills/auth-helper/SKILL.md");
    expect(report.files.map((f) => f.path)).toContain("CLAUDE.md");
    expect(report.files.map((f) => f.path)).toContain(".mcp.json");
    expect(report.files.map((f) => f.path)).toContain(".env.example");

    const skillContent = await readFile(
      path.join(root, ".claude/skills/auth-helper/SKILL.md"),
      "utf8",
    );
    expect(skillContent).toContain("Auth Helper Skill");

    const claudeMd = await readFile(path.join(root, "CLAUDE.md"), "utf8");
    expect(claudeMd).toContain("<!-- vibestack:managed:auth-rules:start -->");
    expect(claudeMd).toContain("Never log raw passwords or session tokens.");
    expect(claudeMd).toContain("<!-- vibestack:managed:auth-rules:end -->");
  });

  it("reports sync status accurately", async () => {
    await installEnvironment(root, claudeAdapter, shared);
    const statusBefore = await inspectEnvironment(root, claudeAdapter, shared);
    expect(statusBefore.files.every((f) => f.inSync)).toBe(true);

    // Modify file
    await writeFile(path.join(root, "CLAUDE.md"), "# Drifted content\n");
    const statusAfter = await inspectEnvironment(root, claudeAdapter, shared);
    const rulesFile = statusAfter.files.find((f) => f.path === "CLAUDE.md");
    expect(rulesFile?.inSync).toBe(false);
  });
});
