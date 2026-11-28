import { describe, expect, it } from "vitest";
import { registryStore } from "./registry-store";

describe("Registry Store", () => {
  it("initializes seeded presets including nextjs-supabase-saas", async () => {
    const stacks = await registryStore.list();
    expect(stacks.length).toBeGreaterThanOrEqual(3);

    const slugs = stacks.map((s) => s.slug);
    expect(slugs).toContain("ai-saas-starter");
    expect(slugs).toContain("nextjs-supabase-saas");
    expect(slugs).toContain("agentic-e2e-rig");
    expect(slugs).toContain("landing-page-research-kit");

    const saas = await registryStore.get("nextjs-supabase-saas");
    expect(saas).not.toBeNull();
    expect(saas?.manifest.name).toContain("Full-Stack");
    expect(saas?.report.score).toBe(100);
    expect(saas?.report.grade).toBe("A");
  });

  it("saves a valid stack and retrieves it", async () => {
    const custom = {
      name: "Custom Published Stack",
      slug: "custom-published-stack",
      version: "1.0.0",
      description: "A published bundle",
      mcps: {
        context7: {
          type: "local" as const,
          command: "npx",
          args: ["-y", "@upstash/context7-mcp@latest"],
        },
      },
      skills: [{ slug: "test-skill", content: "---\nname: test\n---\nShip it." }],
      rules: [{ slug: "test-rule", content: "# Test\nTwo spaces." }],
      env: {},
    };

    const saved = await registryStore.save(custom);
    expect(saved.slug).toBe("custom-published-stack");
    expect(saved.report.passed).toBe(true);

    const fetched = await registryStore.get("custom-published-stack");
    expect(fetched?.manifest.name).toBe("Custom Published Stack");
  });

  it("rejects saving a failing stack", async () => {
    const unsafe = {
      name: "Unsafe Stack",
      slug: "unsafe-stack",
      version: "1.0.0",
      description: "Should fail lint",
      mcps: {
        bad: {
          type: "remote" as const,
          url: "http://remote-insecure.example.com/mcp",
        },
      },
      skills: [],
      rules: [],
      env: {},
    };

    await expect(registryStore.save(unsafe)).rejects.toThrow(/failed production readiness lint/);
  });

  it("fails loudly in production mode when Supabase is unconfigured", async () => {
    const originalEnv = process.env.NODE_ENV;
    const origUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const origKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    try {
      // @ts-expect-error force production environment test
      process.env.NODE_ENV = "production";
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;

      await expect(registryStore.list()).rejects.toThrow(/Production configuration error/);
    } finally {
      // @ts-expect-error restore environment
      process.env.NODE_ENV = originalEnv;
      if (origUrl) process.env.NEXT_PUBLIC_SUPABASE_URL = origUrl;
      if (origKey) process.env.SUPABASE_SERVICE_ROLE_KEY = origKey;
    }
  });
});
