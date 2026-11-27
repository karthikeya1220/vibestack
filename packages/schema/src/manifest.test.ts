import { describe, expect, it } from "vitest";
import {
  apiErrorSchema,
  environmentInstallReportSchema,
  environmentStatusReportSchema,
  healthCheckSchema,
  sharedAgentConfigSchema,
  vibeManifestSchema,
} from "./index";

describe("vibeManifestSchema", () => {
  it("applies defaults for optional fields", () => {
    const parsed = vibeManifestSchema.parse({ name: "demo" });
    expect(parsed).toEqual({
      name: "demo",
      version: "0.1.0",
      environments: ["opencode"],
      mcpServers: {},
    });
  });

  it("accepts shared MCP servers and environment lists", () => {
    const parsed = vibeManifestSchema.parse({
      name: "demo",
      environments: ["opencode", "antigravity"],
      mcpServers: {
        context7: { type: "remote", url: "https://mcp.context7.com/mcp" },
      },
    });
    expect(parsed.environments).toEqual(["opencode", "antigravity"]);
    expect(parsed.mcpServers["context7"]?.type).toBe("remote");
  });

  it("rejects unknown environments and malformed servers", () => {
    expect(
      vibeManifestSchema.safeParse({ name: "demo", environments: ["vscode"] }).success,
    ).toBe(false);
    expect(
      vibeManifestSchema.safeParse({
        name: "demo",
        mcpServers: { broken: { type: "remote", url: "not-a-url" } },
      }).success,
    ).toBe(false);
  });
});

describe("sharedAgentConfigSchema", () => {
  it("parses a config with rules and servers", () => {
    const parsed = sharedAgentConfigSchema.parse({
      mcpServers: { gh: { type: "local", command: "npx", args: ["-y", "gh-mcp"] } },
      rules: "# Rules",
    });
    expect(parsed.rules).toBe("# Rules");
    expect(parsed.mcpServers["gh"]?.type).toBe("local");
  });
});

describe("api schemas", () => {
  it("validates install and status reports", () => {
    expect(
      environmentInstallReportSchema.parse({
        environment: "cursor",
        files: [{ path: ".cursor/mcp.json", outcome: "updated", backupPath: ".cursor/mcp.json.bak" }],
      }).files[0]?.outcome,
    ).toBe("updated");

    expect(
      environmentStatusReportSchema.parse({
        environment: "opencode",
        files: [{ path: "opencode.json", exists: true, inSync: false }],
      }).files[0]?.inSync,
    ).toBe(false);
  });

  it("validates health and error envelopes", () => {
    expect(healthCheckSchema.parse({ status: "healthy", version: "0.1.0", uptimeSeconds: 1.5 }).status).toBe(
      "healthy",
    );
    expect(apiErrorSchema.parse({ error: { code: "E_NOT_FOUND", message: "missing" } }).error.code).toBe(
      "E_NOT_FOUND",
    );
    expect(healthCheckSchema.safeParse({ status: "ok", version: "1", uptimeSeconds: -1 }).success).toBe(
      false,
    );
  });
});
