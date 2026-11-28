import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { opencodeMcpConfigSchema, type SharedAgentConfig } from "@vibestack/schema";
import { opencodeAdapter } from "./opencode";
import { installEnvironment, inspectEnvironment } from "../sync";

const shared: SharedAgentConfig = {
  mcpServers: {
    context7: { type: "remote", url: "https://mcp.context7.com/mcp" },
  },
  rules: "# VibeStack Engineering Guardrails\n",
};

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "vibestack-opencode-"));
});

describe("opencodeAdapter", () => {
  it("implements the expected adapter metadata", () => {
    expect(opencodeAdapter.id).toBe("opencode");
    expect(opencodeAdapter.jsonPath).toBe("opencode.json");
    expect(opencodeAdapter.rulesPath).toBe("AGENTS.md");
  });

  it("creates opencode.json in a bare temp directory", async () => {
    const report = await installEnvironment(root, opencodeAdapter, shared);

    expect(report.environment).toBe("opencode");
    expect(report.files.map((f) => [f.path, f.outcome])).toEqual([
      ["opencode.json", "created"],
      ["AGENTS.md", "created"],
    ]);

    const config = opencodeMcpConfigSchema.parse(
      JSON.parse(await readFile(path.join(root, "opencode.json"), "utf8")),
    );
    expect(config.mcp.servers["context7"]).toEqual({
      type: "remote",
      url: "https://mcp.context7.com/mcp",
    });
    expect(await readFile(path.join(root, "AGENTS.md"), "utf8")).toBe(shared.rules);
  });

  it("preserves user keys, backs up, and is idempotent", async () => {
    await writeFile(
      path.join(root, "opencode.json"),
      JSON.stringify({ $schema: "https://opencode.ai/config.json", model: "my/model" }, null, 2),
    );
    await writeFile(path.join(root, "AGENTS.md"), shared.rules ?? "");

    const first = await installEnvironment(root, opencodeAdapter, shared);
    expect(first.files[0]?.outcome).toBe("updated");
    expect(first.files[0]?.backupPath).toBe("opencode.json.bak");
    expect(first.files[1]?.outcome).toBe("unchanged");

    // Add a server the user already customized, then re-sync: merge keeps user keys.
    await writeFile(
      path.join(root, "opencode.json"),
      JSON.stringify(
        {
          $schema: "https://opencode.ai/config.json",
          model: "my/model",
          mcp: { servers: { mine: { type: "remote", url: "https://mine.example/mcp" } } },
        },
        null,
        2,
      ),
    );

    const second = await installEnvironment(root, opencodeAdapter, shared);
    expect(second.files[0]?.outcome).toBe("updated");
    expect(second.files[0]?.backupPath).toBe("opencode.json.bak");

    const merged = JSON.parse(await readFile(path.join(root, "opencode.json"), "utf8"));
    expect(merged.$schema).toBe("https://opencode.ai/config.json");
    expect(merged.model).toBe("my/model");
    expect(Object.keys(merged.mcp.servers).sort()).toEqual(["context7", "mine"]);

    const third = await installEnvironment(root, opencodeAdapter, shared);
    expect(third.files.every((f) => f.outcome === "unchanged")).toBe(true);
  });

  it("reports sync state without writing", async () => {
    await installEnvironment(root, opencodeAdapter, shared);
    const status = await inspectEnvironment(root, opencodeAdapter, shared);
    expect(status.files.every((f) => f.exists && f.inSync)).toBe(true);

    await writeFile(path.join(root, "opencode.json"), JSON.stringify({ mcp: { servers: {} } }));
    const dirty = await inspectEnvironment(root, opencodeAdapter, shared);
    expect(dirty.files[0]).toEqual({
      path: "opencode.json",
      exists: true,
      inSync: false,
      tampered: true,
    });
  });
});
