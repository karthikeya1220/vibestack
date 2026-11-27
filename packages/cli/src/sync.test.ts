import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { deepMerge } from "./merge";
import { mergeJsonConfig, syncRulesFile } from "./sync";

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
