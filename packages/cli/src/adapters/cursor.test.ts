import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { cursorMcpConfigSchema, type SharedAgentConfig } from "@vibestack/schema";
import { cursorAdapter } from "./cursor";
import { installEnvironment, inspectEnvironment } from "../sync";

const shared: SharedAgentConfig = {
  mcpServers: {
    context7: { type: "remote", url: "https://mcp.context7.com/mcp" },
  },
};

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "vibestack-cursor-"));
});

describe("cursorAdapter", () => {
  it("implements the expected adapter metadata", () => {
    expect(cursorAdapter.id).toBe("cursor");
    expect(cursorAdapter.jsonPath).toBe(".cursor/mcp.json");
    expect(cursorAdapter.rulesPath).toBeNull();
    expect(cursorAdapter.buildRulesContent(shared)).toBeNull();
  });

  it("creates .cursor/mcp.json in a bare temp directory", async () => {
    const report = await installEnvironment(root, cursorAdapter, shared);

    expect(report.files.map((f) => [f.path, f.outcome])).toEqual([
      [".cursor/mcp.json", "created"],
    ]);

    const config = cursorMcpConfigSchema.parse(
      JSON.parse(await readFile(path.join(root, ".cursor/mcp.json"), "utf8")),
    );
    expect(config.mcpServers["context7"]).toEqual({ url: "https://mcp.context7.com/mcp" });
  });

  it("preserves user servers and backs up on merge", async () => {
    const file = path.join(root, ".cursor/mcp.json");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(
      file,
      JSON.stringify({ mcpServers: { mine: { command: "node", args: ["s.js"] } } }, null, 2),
    );

    const report = await installEnvironment(root, cursorAdapter, shared);
    expect(report.files[0]).toEqual({
      path: ".cursor/mcp.json",
      outcome: "updated",
      backupPath: "mcp.json.bak",
    });

    const merged = JSON.parse(await readFile(file, "utf8"));
    expect(merged.mcpServers.mine).toEqual({ command: "node", args: ["s.js"] });
    expect(merged.mcpServers.context7).toEqual({ url: "https://mcp.context7.com/mcp" });

    const again = await installEnvironment(root, cursorAdapter, shared);
    expect(again.files[0]?.outcome).toBe("unchanged");

    const status = await inspectEnvironment(root, cursorAdapter, shared);
    expect(status.files).toEqual([{ path: ".cursor/mcp.json", exists: true, inSync: true }]);
  });
});
