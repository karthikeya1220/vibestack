import { describe, expect, it } from "vitest";
import { ManifestSchema } from "./index";

const valid = {
  name: "Acme Stack",
  slug: "acme-stack",
  version: "2.1.0-beta.1",
  description: "Example portable stack bundle",
  mcps: {
    context7: {
      type: "local",
      command: "npx",
      args: ["-y", "@upstash/context7-mcp@latest"],
    },
    docs: { type: "remote", url: "https://mcp.example.com/mcp" },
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
      globs: ["*.ts", "*.tsx"],
    },
  ],
  env: {
    DATABASE_URL: "Postgres connection string",
    API_KEY: "",
  },
};

describe("ManifestSchema", () => {
  it("parses a self-contained bundle with inline mcps, skills, rules, and env", () => {
    const parsed = ManifestSchema.parse(valid);

    expect(parsed.mcps["context7"]).toEqual({
      type: "local",
      command: "npx",
      args: ["-y", "@upstash/context7-mcp@latest"],
    });
    expect(parsed.mcps["docs"]?.type).toBe("remote");
    expect(parsed.skills[0]?.slug).toBe("ship-it");
    expect(parsed.rules[0]?.globs).toEqual(["*.ts", "*.tsx"]);
    expect(parsed.env["DATABASE_URL"]).toBe("Postgres connection string");
  });

  it("defaults skills, rules, env, prompts, and envHints when omitted", () => {
    const parsed = ManifestSchema.parse({
      name: "Minimal",
      slug: "minimal",
      version: "1.0.0",
      description: "No payloads",
      mcps: {},
    });
    expect(parsed.skills).toEqual([]);
    expect(parsed.rules).toEqual([]);
    expect(parsed.env).toEqual({});
    expect(parsed.prompts).toEqual([]);
    expect(parsed.envHints).toEqual({});
  });

  it("parses valid prompts and envHints", () => {
    const parsed = ManifestSchema.parse({
      ...valid,
      prompts: [
        { title: "Plan feature", stage: "plan", prompt: "Plan step by step." },
        { title: "Build feature", stage: "build", prompt: "Implement code." },
        { title: "Audit code", stage: "audit", prompt: "Audit security." },
      ],
      envHints: {
        DATABASE_URL: "Configure in Supabase dashboard",
      },
    });
    expect(parsed.prompts).toHaveLength(3);
    expect(parsed.prompts[0]?.stage).toBe("plan");
    expect(parsed.envHints["DATABASE_URL"]).toBe("Configure in Supabase dashboard");
  });

  it("rejects bad slug, version, mcps, and empty skill content", () => {
    expect(ManifestSchema.safeParse({ ...valid, slug: "Bad Slug" }).success).toBe(false);
    expect(ManifestSchema.safeParse({ ...valid, version: "1.2" }).success).toBe(false);
    expect(
      ManifestSchema.safeParse({
        ...valid,
        mcps: { broken: { type: "remote", url: "not-a-url" } },
      }).success,
    ).toBe(false);
    expect(
      ManifestSchema.safeParse({ ...valid, skills: [{ slug: "empty", content: "" }] }).success,
    ).toBe(false);
    expect(ManifestSchema.safeParse({ ...valid, mcps: undefined }).success).toBe(false);
  });
});
