import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import type { SharedAgentConfig } from "@vibestack/schema";
import { antigravityAdapter } from "../src/adapters/antigravity";
import { claudeAdapter } from "../src/adapters/claude";
import { cursorAdapter } from "../src/adapters/cursor";
import { opencodeAdapter } from "../src/adapters/opencode";
import { installEnvironment } from "../src/sync";

const testShared: SharedAgentConfig = {
  mcpServers: {
    context7: { type: "remote", url: "https://mcp.context7.com/mcp" },
    localTool: {
      type: "local",
      command: "npx",
      args: ["-y", "@example/mcp@1.0.0"],
      env: { KEY: "value" },
    },
  },
  rules: "# Standard Rules\nFollow all best practices.\n",
};

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "vibestack-golden-"));
});

describe("Golden-file adapter tests", () => {
  it("claude adapter output matches golden files exactly", async () => {
    await installEnvironment(root, claudeAdapter, testShared);

    const actualMcp = await readFile(path.join(root, ".mcp.json"), "utf8");
    const expectedMcp = await readFile(
      path.resolve(__dirname, "golden/claude/expected.mcp.json"),
      "utf8",
    );
    expect(actualMcp).toBe(expectedMcp);

    const actualRules = await readFile(path.join(root, "CLAUDE.md"), "utf8");
    const expectedRules = await readFile(
      path.resolve(__dirname, "golden/claude/expected.CLAUDE.md"),
      "utf8",
    );
    expect(actualRules).toBe(expectedRules);
  });

  it("opencode adapter output matches golden files exactly", async () => {
    await installEnvironment(root, opencodeAdapter, testShared);

    const actualMcp = await readFile(path.join(root, "opencode.json"), "utf8");
    const expectedMcp = await readFile(
      path.resolve(__dirname, "golden/opencode/expected.opencode.json"),
      "utf8",
    );
    expect(actualMcp).toBe(expectedMcp);

    const actualRules = await readFile(path.join(root, "AGENTS.md"), "utf8");
    const expectedRules = await readFile(
      path.resolve(__dirname, "golden/opencode/expected.AGENTS.md"),
      "utf8",
    );
    expect(actualRules).toBe(expectedRules);
  });

  it("antigravity adapter output matches golden files exactly", async () => {
    await installEnvironment(root, antigravityAdapter, testShared);

    const actualMcp = await readFile(path.join(root, ".agents/mcp_config.json"), "utf8");
    const expectedMcp = await readFile(
      path.resolve(__dirname, "golden/antigravity/expected.mcp_config.json"),
      "utf8",
    );
    expect(actualMcp).toBe(expectedMcp);

    const actualRules = await readFile(path.join(root, ".agents/rules/architecture.md"), "utf8");
    const expectedRules = await readFile(
      path.resolve(__dirname, "golden/antigravity/expected.rules.md"),
      "utf8",
    );
    expect(actualRules).toBe(expectedRules);
  });

  it("cursor adapter output matches golden files exactly", async () => {
    await installEnvironment(root, cursorAdapter, testShared);

    const actualMcp = await readFile(path.join(root, ".cursor/mcp.json"), "utf8");
    const expectedMcp = await readFile(
      path.resolve(__dirname, "golden/cursor/expected.mcp.json"),
      "utf8",
    );
    expect(actualMcp).toBe(expectedMcp);
  });
});
