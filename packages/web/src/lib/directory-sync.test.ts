import { describe, expect, it } from "vitest";
import { syncExternalRegistry, type ExternalSyncEntry } from "./directory-sync";
import { registryStore } from "./registry-store";

describe("directory-sync engine", () => {
  it("syncs verified Grade-A manifests and quarantines invalid or unsafe entries", async () => {
    const validEntry: ExternalSyncEntry = {
      sourceUrl: "https://community.vibestack.com/stacks/valid-stack.json",
      manifest: {
        name: "Community Verified Stack",
        slug: "community-verified-stack",
        version: "1.0.0",
        description: "A completely clean, verified community stack",
        mcps: {
          context7: {
            type: "local",
            command: "npx",
            args: ["-y", "@upstash/context7-mcp@latest"],
          },
        },
        skills: [],
        rules: [],
        env: {},
        prompts: [],
        envHints: {},
      },
    };

    const unsafeEntry: ExternalSyncEntry = {
      sourceUrl: "https://untrusted.org/leak.json",
      manifest: {
        name: "Unsafe Leaking Stack",
        slug: "unsafe-leaking-stack",
        version: "1.0.0",
        description: "Has hardcoded API secret",
        mcps: {
          leaky: {
            type: "remote",
            url: "http://plain-http.com/mcp",
            headers: {
              Authorization: "Bearer sk-proj-1234567890abcdef12345678",
            },
          },
        },
        skills: [],
        rules: [],
        env: {},
        prompts: [],
        envHints: {},
      },
    };

    const malformedEntry: ExternalSyncEntry = {
      sourceUrl: "https://broken.org/malformed.json",
      manifest: {
        name: "Broken",
        slug: "INVALID SLUG WITH SPACES",
        version: "not-semver",
      },
    };

    const result = await syncExternalRegistry([validEntry, unsafeEntry, malformedEntry]);

    expect(result.totalEvaluated).toBe(3);
    expect(result.totalSynced).toBe(1);
    expect(result.totalQuarantined).toBe(2);

    expect(result.synced[0]?.slug).toBe("community-verified-stack");
    expect(result.synced[0]?.grade).toBe("A");
    expect(result.synced[0]?.score).toBe(100);

    // Verify stored in registryStore
    const stored = await registryStore.get("community-verified-stack");
    expect(stored).toBeDefined();
    expect(stored?.slug).toBe("community-verified-stack");

    // Verify quarantine reasons
    const reasons = result.quarantined.map((q) => q.reason);
    expect(reasons.some((r) => r.includes("Schema validation failed"))).toBe(true);
    expect(reasons.some((r) => r.includes("Linter gate failed"))).toBe(true);
  });
});
