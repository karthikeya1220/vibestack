import { describe, expect, it } from "vitest";
import { ManifestSchema } from "./index";

const valid = {
  name: "VibeStack Web",
  slug: "vibestack-web",
  version: "1.2.3-beta.1",
  description: "Next.js frontend for VibeStack",
  mcps: ["context7", "playwright"],
  skills: ["verification", "add-cli-command"],
  rules: ["AGENTS.md"],
  env: ["opencode", "antigravity"],
};

describe("ManifestSchema", () => {
  it("parses a valid starter manifest and rejects bad slug or version", () => {
    const parsed = ManifestSchema.parse(valid);

    expect(parsed.slug).toBe("vibestack-web");
    expect(parsed.mcps).toEqual(["context7", "playwright"]);
    expect(parsed.skills).toEqual(["verification", "add-cli-command"]);
    expect(parsed.env).toEqual(["opencode", "antigravity"]);

    expect(ManifestSchema.safeParse({ ...valid, slug: "Bad Slug" }).success).toBe(false);
    expect(ManifestSchema.safeParse({ ...valid, version: "1.2" }).success).toBe(false);
    expect(ManifestSchema.safeParse({ ...valid, env: ["vscode"] }).success).toBe(false);
  });
});
