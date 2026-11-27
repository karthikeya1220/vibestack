import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { deepMerge } from "./merge";
import { appendEnvExample, mergeJsonConfig, syncOwnedFile, syncRulesFile } from "./sync";

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "vibestack-sync-"));
});

describe("deepMerge", () => {
  it("preserves user keys and merges nested objects", () => {
    const merged = deepMerge(
      { keep: 1, nested: { a: 1, b: 2 } },
      { nested: { b: 3, c: 4 }, added: true },
    );
    expect(merged).toEqual({ keep: 1, nested: { a: 1, b: 3, c: 4 }, added: true });
  });

  it("replaces arrays wholesale", () => {
    expect(deepMerge({ list: [1, 2, 3] }, { list: [9] })).toEqual({ list: [9] });
  });

  it("replaces whole entries under replaceEntryPaths without stale keys", () => {
    const merged = deepMerge(
      {
        $schema: "https://opencode.ai/config.json",
        model: "my/model",
        mcp: {
          timeout: { startup: 45000 },
          servers: {
            context7: { type: "remote", url: "https://old.example/mcp" },
            mine: { type: "remote", url: "https://mine.example/mcp" },
          },
        },
      },
      {
        mcp: {
          servers: { context7: { type: "local", command: ["npx", "-y", "ctx"] } },
        },
      },
      { replaceEntryPaths: ["mcp.servers"] },
    );

    expect(merged).toEqual({
      $schema: "https://opencode.ai/config.json",
      model: "my/model",
      mcp: {
        timeout: { startup: 45000 },
        servers: {
          context7: { type: "local", command: ["npx", "-y", "ctx"] },
          mine: { type: "remote", url: "https://mine.example/mcp" },
        },
      },
    });
    expect(JSON.stringify(merged)).not.toContain("https://old.example/mcp");
  });
});

describe("mergeJsonConfig replaceEntryPaths", () => {
  it("switches a server from remote to local with zero stale keys", async () => {
    const file = path.join(root, "opencode.json");
    await writeFile(
      file,
      JSON.stringify(
        {
          $schema: "https://opencode.ai/config.json",
          mcp: {
            timeout: { startup: 45000 },
            servers: {
              context7: { type: "remote", url: "https://old.example/mcp" },
              mine: { type: "remote", url: "https://mine.example/mcp" },
            },
          },
        },
        null,
        2,
      ),
    );

    const outcome = await mergeJsonConfig(
      root,
      "opencode.json",
      { mcp: { servers: { context7: { type: "local", command: ["npx", "-y", "ctx"] } } } },
      { replaceEntryPaths: ["mcp.servers"] },
    );
    expect(outcome.outcome).toBe("updated");
    expect(outcome.backupPath).toBe("opencode.json.bak");

    const merged = JSON.parse(await readFile(file, "utf8"));
    expect(merged.mcp.servers.context7).toEqual({
      type: "local",
      command: ["npx", "-y", "ctx"],
    });
    expect(JSON.stringify(merged)).not.toContain("https://old.example/mcp");
    expect(merged.mcp.servers.mine).toEqual({ type: "remote", url: "https://mine.example/mcp" });
    expect(merged.mcp.timeout).toEqual({ startup: 45000 });
    expect(merged.$schema).toBe("https://opencode.ai/config.json");

    const again = await mergeJsonConfig(
      root,
      "opencode.json",
      { mcp: { servers: { context7: { type: "local", command: ["npx", "-y", "ctx"] } } } },
      { replaceEntryPaths: ["mcp.servers"] },
    );
    expect(again.outcome).toBe("unchanged");
  });
});

describe("syncOwnedFile", () => {
  it("creates, leaves untouched, and backs up before replacing", async () => {
    const created = await syncOwnedFile(root, "skills/demo/SKILL.md", "# Demo\n");
    expect(created.outcome).toBe("created");
    expect(await readFile(path.join(root, "skills/demo/SKILL.md"), "utf8")).toBe("# Demo\n");

    const same = await syncOwnedFile(root, "skills/demo/SKILL.md", "# Demo\n");
    expect(same.outcome).toBe("unchanged");

    const updated = await syncOwnedFile(root, "skills/demo/SKILL.md", "# Demo v2\n");
    expect(updated.outcome).toBe("updated");
    expect(updated.backupPath).toBe("SKILL.md.bak");
    expect(await readFile(path.join(root, "skills/demo/SKILL.md"), "utf8")).toBe("# Demo v2\n");
    expect(await readFile(path.join(root, "skills/demo/SKILL.md.bak"), "utf8")).toBe("# Demo\n");
  });
});

describe("appendEnvExample", () => {
  it("creates .env.example with a comment per key", async () => {
    const outcome = await appendEnvExample(root, {
      DATABASE_URL: "Postgres connection string",
      API_KEY: "",
    });
    expect(outcome?.outcome).toBe("created");
    const text = await readFile(path.join(root, ".env.example"), "utf8");
    expect(text).toBe("# Postgres connection string\nDATABASE_URL=\nAPI_KEY=\n");
  });

  it("never overwrites existing keys, appends only missing ones, with a backup", async () => {
    const file = path.join(root, ".env.example");
    await writeFile(file, "API_KEY=keep-me\nOTHER=1\n");

    const outcome = await appendEnvExample(root, {
      DATABASE_URL: "Postgres connection string",
      API_KEY: "ignored description",
    });
    expect(outcome?.outcome).toBe("updated");
    expect(outcome?.backupPath).toBe(".env.example.bak");

    const text = await readFile(file, "utf8");
    expect(text).toContain("API_KEY=keep-me");
    expect(text).toContain("# Postgres connection string");
    expect(text).toContain("DATABASE_URL=");
    expect(text).toContain("OTHER=1");
    expect((text.match(/^API_KEY=/gm) ?? []).length).toBe(1);

    const again = await appendEnvExample(root, { API_KEY: "ignored description" });
    expect(again?.outcome).toBe("unchanged");
  });

  it("returns null for an empty env and unchanged for a complete file", async () => {
    expect(await appendEnvExample(root, {})).toBeNull();
    await writeFile(path.join(root, ".env.example"), "DATABASE_URL=\n");
    const outcome = await appendEnvExample(root, { DATABASE_URL: "desc" });
    expect(outcome?.outcome).toBe("unchanged");
  });
});

describe("mergeJsonConfig", () => {
  it("creates a missing file", async () => {
    const outcome = await mergeJsonConfig(root, "cfg/app.json", { mcpServers: { a: { url: "u" } } });
    expect(outcome.outcome).toBe("created");
    const written = JSON.parse(await readFile(path.join(root, "cfg/app.json"), "utf8"));
    expect(written).toEqual({ mcpServers: { a: { url: "u" } } });
  });

  it("leaves an already-synced file untouched", async () => {
    const file = path.join(root, "app.json");
    await writeFile(file, JSON.stringify({ userKey: true, mcpServers: { a: { url: "u" } } }, null, 2));
    const outcome = await mergeJsonConfig(root, "app.json", { mcpServers: { a: { url: "u" } } });
    expect(outcome.outcome).toBe("unchanged");
    expect(outcome.backupPath).toBeUndefined();
  });

  it("deep-merges, preserves user keys, and backs up before writing", async () => {
    const file = path.join(root, "app.json");
    await writeFile(
      file,
      JSON.stringify({ userKey: "precious", mcpServers: { custom: { url: "mine" } } }, null, 2),
    );

    const outcome = await mergeJsonConfig(root, "app.json", {
      mcpServers: { shared: { url: "ours" } },
    });

    expect(outcome.outcome).toBe("updated");
    expect(outcome.backupPath).toBe("app.json.bak");

    const merged = JSON.parse(await readFile(file, "utf8"));
    expect(merged.userKey).toBe("precious");
    expect(merged.mcpServers).toEqual({ custom: { url: "mine" }, shared: { url: "ours" } });

    const backup = JSON.parse(await readFile(`${file}.bak`, "utf8"));
    expect(backup).toEqual({ userKey: "precious", mcpServers: { custom: { url: "mine" } } });
  });
});

describe("syncRulesFile", () => {
  const canonical = "# Rules\n\n- rule one\n";

  it("creates a missing rules file", async () => {
    const outcome = await syncRulesFile(root, "rules.md", canonical);
    expect(outcome.outcome).toBe("created");
    expect(await readFile(path.join(root, "rules.md"), "utf8")).toBe(canonical);
  });

  it("leaves an identical file untouched (no markers added)", async () => {
    await writeFile(path.join(root, "rules.md"), canonical);
    const outcome = await syncRulesFile(root, "rules.md", canonical);
    expect(outcome.outcome).toBe("unchanged");
    expect(await readFile(path.join(root, "rules.md"), "utf8")).toBe(canonical);
  });

  it("replaces only the managed block and preserves user text", async () => {
    const file = path.join(root, "rules.md");
    await writeFile(
      file,
      [
        "# User preface",
        "<!-- vibestack:managed:start -->",
        "# Rules",
        "",
        "- stale rule",
        "<!-- vibestack:managed:end -->",
        "# User epilogue",
        "",
      ].join("\n"),
    );

    const outcome = await syncRulesFile(root, "rules.md", canonical);
    expect(outcome.outcome).toBe("updated");
    expect(outcome.backupPath).toBe("rules.md.bak");

    const next = await readFile(file, "utf8");
    expect(next).toContain("# User preface");
    expect(next).toContain("# User epilogue");
    expect(next).toContain("- rule one");
    expect(next).not.toContain("- stale rule");
  });

  it("backs up a differing unmanaged file before replacing it", async () => {
    const file = path.join(root, "rules.md");
    await writeFile(file, "# Hand-edited rules\n");

    const outcome = await syncRulesFile(root, "rules.md", canonical);
    expect(outcome.outcome).toBe("updated");
    expect(await readFile(`${file}.bak`, "utf8")).toBe("# Hand-edited rules\n");
    expect(await readFile(file, "utf8")).toBe(`<!-- vibestack:managed:start -->\n${canonical}<!-- vibestack:managed:end -->\n`);
  });
});
