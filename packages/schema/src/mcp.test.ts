import { describe, expect, it } from "vitest";
import {
  antigravityMcpConfigSchema,
  cursorMcpConfigSchema,
  mcpServerSchema,
  mapMcpServers,
  opencodeMcpConfigSchema,
  toAntigravityMcpServer,
  toCursorMcpServer,
  toOpenCodeMcpServer,
} from "./index";
import type { McpServers } from "./index";

const servers: McpServers = {
  context7: { type: "remote", url: "https://mcp.context7.com/mcp" },
  localTool: {
    type: "local",
    command: "npx",
    args: ["-y", "@example/mcp-server"],
    env: { LOG_LEVEL: "info" },
  },
};

describe("mcpServerSchema", () => {
  it("parses local servers with command + args", () => {
    const parsed = mcpServerSchema.parse({ type: "local", command: "node", args: ["server.js"] });
    expect(parsed.type).toBe("local");
  });

  it("rejects a remote server without a valid url", () => {
    expect(mcpServerSchema.safeParse({ type: "remote", url: "nope" }).success).toBe(false);
  });
});

describe("OpenCode mapping", () => {
  it("produces a config that validates against the OpenCode schema", () => {
    const mapped = mapMcpServers(servers, toOpenCodeMcpServer);
    const config = opencodeMcpConfigSchema.parse({ mcp: { servers: mapped } });

    expect(config.mcp.servers["context7"]).toEqual({
      type: "remote",
      url: "https://mcp.context7.com/mcp",
    });
    expect(config.mcp.servers["localTool"]).toEqual({
      type: "local",
      command: ["npx", "-y", "@example/mcp-server"],
      environment: { LOG_LEVEL: "info" },
    });
  });
});

describe("Antigravity mapping", () => {
  it("produces a config that validates against the Antigravity schema", () => {
    const mapped = mapMcpServers(servers, toAntigravityMcpServer);
    const config = antigravityMcpConfigSchema.parse({ mcpServers: mapped });

    expect(config.mcpServers["context7"]).toEqual({
      type: "http",
      url: "https://mcp.context7.com/mcp",
    });
    expect(config.mcpServers["localTool"]).toEqual({
      command: "npx",
      args: ["-y", "@example/mcp-server"],
      env: { LOG_LEVEL: "info" },
    });
  });

  it("accepts alternate transport spellings from user-edited files", () => {
    expect(
      antigravityMcpConfigSchema.safeParse({
        mcpServers: { legacy: { httpUrl: "https://example.com/mcp" } },
      }).success,
    ).toBe(true);
    expect(
      antigravityMcpConfigSchema.safeParse({ mcpServers: { empty: {} } }).success,
    ).toBe(false);
  });
});

describe("Cursor mapping", () => {
  it("produces a config that validates against the Cursor schema", () => {
    const mapped = mapMcpServers(servers, toCursorMcpServer);
    const config = cursorMcpConfigSchema.parse({ mcpServers: mapped });

    expect(config.mcpServers["context7"]).toEqual({ url: "https://mcp.context7.com/mcp" });
    expect(config.mcpServers["localTool"]).toEqual({
      command: "npx",
      args: ["-y", "@example/mcp-server"],
      env: { LOG_LEVEL: "info" },
    });
  });
});
