import { z } from "zod";

// ---------------------------------------------------------------------------
// Normalized shape (used by `vibestack.json` and as input to adapters)
// ---------------------------------------------------------------------------

export const localMcpServerSchema = z.object({
  type: z.literal("local"),
  command: z.string().min(1),
  args: z.array(z.string()).optional(),
  cwd: z.string().min(1).optional(),
  env: z.record(z.string(), z.string()).optional(),
  disabled: z.boolean().optional(),
});

export const remoteMcpServerSchema = z.object({
  type: z.literal("remote"),
  url: z.url(),
  headers: z.record(z.string(), z.string()).optional(),
  disabled: z.boolean().optional(),
});

export const mcpServerSchema = z.discriminatedUnion("type", [
  localMcpServerSchema,
  remoteMcpServerSchema,
]);
export type McpServer = z.infer<typeof mcpServerSchema>;

export const mcpServersSchema = z.record(z.string().min(1), mcpServerSchema);
export type McpServers = z.infer<typeof mcpServersSchema>;

/** Maps every server in a record through an adapter-specific converter. */
export function mapMcpServers<T>(servers: McpServers, map: (server: McpServer) => T): Record<string, T> {
  return Object.fromEntries(Object.entries(servers).map(([name, server]) => [name, map(server)]));
}

// ---------------------------------------------------------------------------
// OpenCode target shape (`opencode.json` -> `mcp.servers`)
// See https://opencode.ai/docs/mcp-servers
// ---------------------------------------------------------------------------

export const opencodeMcpServerSchema = z.union([
  z.object({
    type: z.literal("local"),
    command: z.array(z.string().min(1)).min(1),
    cwd: z.string().min(1).optional(),
    environment: z.record(z.string(), z.string()).optional(),
    disabled: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("remote"),
    url: z.url(),
    headers: z.record(z.string(), z.string()).optional(),
    disabled: z.boolean().optional(),
  }),
]);
export type OpenCodeMcpServer = z.infer<typeof opencodeMcpServerSchema>;

export const opencodeMcpConfigSchema = z.looseObject({
  mcp: z.object({
    servers: z.record(z.string().min(1), opencodeMcpServerSchema),
  }),
});

export function toOpenCodeMcpServer(server: McpServer): OpenCodeMcpServer {
  if (server.type === "local") {
    return opencodeMcpServerSchema.parse({
      type: "local",
      command: [server.command, ...(server.args ?? [])],
      ...(server.cwd !== undefined ? { cwd: server.cwd } : {}),
      ...(server.env !== undefined ? { environment: server.env } : {}),
      ...(server.disabled !== undefined ? { disabled: server.disabled } : {}),
    });
  }
  return opencodeMcpServerSchema.parse({
    type: "remote",
    url: server.url,
    ...(server.headers !== undefined ? { headers: server.headers } : {}),
    ...(server.disabled !== undefined ? { disabled: server.disabled } : {}),
  });
}

// ---------------------------------------------------------------------------
// Antigravity target shape (`.agents/mcp_config.json` -> `mcpServers`).
// Tolerant: accepts `url` or `httpUrl`, and stdio `command`/`args`/`env`,
// because Antigravity accepts several MCP transport spellings.
// ---------------------------------------------------------------------------

export const antigravityMcpServerSchema = z
  .object({
    type: z.string().optional(),
    url: z.url().optional(),
    httpUrl: z.url().optional(),
    headers: z.record(z.string(), z.string()).optional(),
    command: z.string().min(1).optional(),
    args: z.array(z.string()).optional(),
    env: z.record(z.string(), z.string()).optional(),
    disabled: z.boolean().optional(),
  })
  .refine(
    (server) =>
      server.url !== undefined || server.httpUrl !== undefined || server.command !== undefined,
    { message: "MCP server must define url, httpUrl, or command" },
  );
export type AntigravityMcpServer = z.infer<typeof antigravityMcpServerSchema>;

export const antigravityMcpConfigSchema = z.looseObject({
  mcpServers: z.record(z.string().min(1), antigravityMcpServerSchema),
});

export function toAntigravityMcpServer(server: McpServer): AntigravityMcpServer {
  if (server.type === "local") {
    return antigravityMcpServerSchema.parse({
      command: server.command,
      ...(server.args !== undefined ? { args: server.args } : {}),
      ...(server.env !== undefined ? { env: server.env } : {}),
      ...(server.disabled !== undefined ? { disabled: server.disabled } : {}),
    });
  }
  return antigravityMcpServerSchema.parse({
    type: "http",
    url: server.url,
    ...(server.headers !== undefined ? { headers: server.headers } : {}),
    ...(server.disabled !== undefined ? { disabled: server.disabled } : {}),
  });
}

// ---------------------------------------------------------------------------
// Cursor target shape (`.cursor/mcp.json` -> `mcpServers`)
// ---------------------------------------------------------------------------

export const cursorMcpServerSchema = z
  .object({
    url: z.url().optional(),
    command: z.string().min(1).optional(),
    args: z.array(z.string()).optional(),
    env: z.record(z.string(), z.string()).optional(),
    disabled: z.boolean().optional(),
  })
  .refine((server) => server.url !== undefined || server.command !== undefined, {
    message: "MCP server must define url or command",
  });
export type CursorMcpServer = z.infer<typeof cursorMcpServerSchema>;

export const cursorMcpConfigSchema = z.looseObject({
  mcpServers: z.record(z.string().min(1), cursorMcpServerSchema),
});

export function toCursorMcpServer(server: McpServer): CursorMcpServer {
  if (server.type === "local") {
    return cursorMcpServerSchema.parse({
      command: server.command,
      ...(server.args !== undefined ? { args: server.args } : {}),
      ...(server.env !== undefined ? { env: server.env } : {}),
      ...(server.disabled !== undefined ? { disabled: server.disabled } : {}),
    });
  }
  return cursorMcpServerSchema.parse({
    url: server.url,
    ...(server.disabled !== undefined ? { disabled: server.disabled } : {}),
  });
}

// ---------------------------------------------------------------------------
// Claude Code target shape (`.mcp.json` -> `mcpServers`)
// ---------------------------------------------------------------------------

export const claudeMcpServerSchema = antigravityMcpServerSchema;
export type ClaudeMcpServer = AntigravityMcpServer;
export const toClaudeMcpServer = toAntigravityMcpServer;

export const claudeMcpConfigSchema = z.looseObject({
  mcpServers: z.record(z.string().min(1), claudeMcpServerSchema),
});

