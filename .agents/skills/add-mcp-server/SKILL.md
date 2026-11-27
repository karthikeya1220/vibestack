---
name: Add MCP Server
description: Add a new shared MCP server to every agent environment (OpenCode, Antigravity, Cursor) in this repo safely, using vibestack.json as the source of truth. Use when asked to add, remove, or update an MCP server for the team.
---

# Add MCP Server

MCP servers are defined once in the root `vibestack.json` and synced into each
environment's own config file by the `vibe` CLI. Never hand-edit server entries
in `opencode.json`, `.agents/mcp_config.json`, or `.cursor/mcp.json` — the next
install would overwrite them.

## Steps

1. Edit `vibestack.json` and add the server under `mcpServers`, using the
   normalized shape defined by `mcpServerSchema` in `packages/schema/src/mcp.ts`:

   ```jsonc
   // remote (Streamable HTTP)
   { "type": "remote", "url": "https://mcp.example.com/mcp" }

   // local (stdio)
   { "type": "local", "command": "npx", "args": ["-y", "@example/mcp"], "env": { "KEY": "value" } }
   ```

2. Validate the manifest and sync it into every configured environment:

   ```sh
   node packages/cli/dist/index.js install
   ```

   The CLI deep-merges into each existing config file, preserves unrelated user
   keys, and writes a `.bak` backup before modifying anything.

3. Confirm the result:

   ```sh
   node packages/cli/dist/index.js status
   ```

   Every reported file must be `synced`. The command exits non-zero otherwise.

4. Run the verification workflow (`npm run typecheck` and `npm test`) before
   committing.

## Rules

- All MCP shapes live in `packages/schema/src/mcp.ts` as Zod schemas; infer
  types with `z.infer`. Never redefine them elsewhere.
- Secrets never go into `vibestack.json` or generated config files. Reference
  environment variables (OpenCode supports `{env:NAME}` substitution) or use
  OAuth-enabled remote servers.
- If an environment needs a different transport spelling (for example
  Antigravity's `httpUrl`), extend the tolerant target schema and the mapping
  function in `packages/schema/src/mcp.ts` — not the generated files.
