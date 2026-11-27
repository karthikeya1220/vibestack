import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { antigravityMcpConfigSchema, type SharedAgentConfig } from "@vibestack/schema";
import { antigravityAdapter } from "./antigravity";
import { installEnvironment, inspectEnvironment } from "../sync";

const shared: SharedAgentConfig = {
  mcpServers: {
    context7: { type: "remote", url: "https://mcp.context7.com/mcp" },
    local: { type: "local", command: "npx", args: ["-y", "example-mcp"] },
  },
  rules: "# VibeStack Engineering Guardrails\n",
};

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "vibestack-antigravity-"));
});

describe("antigravityAdapter", () => {
  it("implements the expected adapter metadata", () => {
    expect(antigravityAdapter.id).toBe("antigravity");
    expect(antigravityAdapter.jsonPath).toBe(".agents/mcp_config.json");
    expect(antigravityAdapter.rulesPath).toBe(".agents/rules/architecture.md");
  });

  it("creates the MCP config and rules mirror in a bare temp directory", async () => {
    const report = await installEnvironment(root, antigravityAdapter, shared);

    expect(report.files.map((f) => [f.path, f.outcome])).toEqual([
      [".agents/mcp_config.json", "created"],
      [".agents/rules/architecture.md", "created"],
    ]);

    const config = antigravityMcpConfigSchema.parse(
      JSON.parse(await readFile(path.join(root, ".agents/mcp_config.json"), "utf8")),
    );
    expect(config.mcpServers["context7"]).toEqual({
      type: "http",
      url: "https://mcp.context7.com/mcp",
    });
    expect(config.mcpServers["local"]).toEqual({ command: "npx", args: ["-y", "example-mcp"] });
    expect(await readFile(path.join(root, ".agents/rules/architecture.md"), "utf8")).toBe(
      shared.rules,
    );
  });

  it("merges into an existing config preserving user servers, with a backup", async () => {
    const file = path.join(root, ".agents/mcp_config.json");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(
      file,
      JSON.stringify({ mcpServers: { mine: { url: "https://mine.example/mcp" } } }, null, 2),
    );

    const report = await installEnvironment(root, antigravityAdapter, shared);
    expect(report.files[0]?.outcome).toBe("updated");
    expect(report.files[0]?.backupPath).toBe("mcp_config.json.bak");

    const merged = JSON.parse(await readFile(file, "utf8"));
    expect(Object.keys(merged.mcpServers).sort()).toEqual(["context7", "local", "mine"]);

    const backup = JSON.parse(await readFile(`${file}.bak`, "utf8"));
    expect(backup.mcpServers).toEqual({ mine: { url: "https://mine.example/mcp" } });
  });

  it("updates the rules mirror when AGENTS.md changes, backing up user edits", async () => {
    await installEnvironment(root, antigravityAdapter, shared);

    const rulesFile = path.join(root, ".agents/rules/architecture.md");
    await writeFile(rulesFile, "# User edited the mirror directly\n");

    const changed: SharedAgentConfig = { ...shared, rules: "# New rules\n" };
    const report = await installEnvironment(root, antigravityAdapter, changed);

    expect(report.files[1]).toEqual({
      path: ".agents/rules/architecture.md",
      outcome: "updated",
      backupPath: "architecture.md.bak",
    });
    expect(await readFile(`${rulesFile}.bak`, "utf8")).toBe(
      "# User edited the mirror directly\n",
    );
    const next = await readFile(rulesFile, "utf8");
    expect(next).toContain("# New rules");
    expect(next).toContain("<!-- vibestack:managed:start -->");
  });

  it("reports sync state", async () => {
    await installEnvironment(root, antigravityAdapter, shared);
    const status = await inspectEnvironment(root, antigravityAdapter, shared);
    expect(status.files).toEqual([
      { path: ".agents/mcp_config.json", exists: true, inSync: true },
      { path: ".agents/rules/architecture.md", exists: true, inSync: true },
    ]);
  });
});
