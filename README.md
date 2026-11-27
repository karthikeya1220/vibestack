# VibeStack

Agent-ready TypeScript monorepo with shared engineering rules, skills, and MCP
configuration for **OpenCode**, **Antigravity**, and **Cursor** — kept in sync
by a single CLI.

## Layout

```
.
├── AGENTS.md                     # Shared rules (source of truth, auto-loaded by OpenCode)
├── vibestack.json                # Source of truth: environments + shared MCP servers
├── opencode.json                 # OpenCode config   (generated/merged by `vibe install`)
├── .agents/
│   ├── rules/architecture.md     # Antigravity rules (byte-identical mirror of AGENTS.md)
│   ├── mcp_config.json           # Antigravity MCP config (merged by `vibe install`)
│   └── skills/                   # Shared skills, auto-discovered by OpenCode and Antigravity
│       ├── verification/SKILL.md
│       └── add-mcp-server/SKILL.md
├── .cursor/mcp.json              # Cursor MCP config (merged by `vibe install`)
├── packages/
│   ├── schema/                   # @vibestack/schema — all Zod schemas + inferred types
│   ├── cli/                      # @vibestack/cli — `vibe` binary
│   └── web/                      # @vibestack/web — Next.js, scaffolded in a later sprint
├── tsconfig.base.json            # strict, noUncheckedIndexedAccess, moduleResolution: bundler
└── turbo.json                    # build / typecheck / test task graph
```

## Getting started

```sh
pnpm install
pnpm build        # builds @vibestack/schema, then @vibestack/cli
pnpm typecheck    # tsc --noEmit across packages
pnpm test         # vitest across packages
```

## The `vibe` CLI

```sh
node packages/cli/dist/index.js install   # sync vibestack.json + AGENTS.md into all environments
node packages/cli/dist/index.js status    # report sync state (exits 1 when out of sync)
node packages/cli/dist/index.js install --env opencode --root .
node packages/cli/dist/index.js --help
```

### Safety model

When `vibe install` modifies `opencode.json`, `.agents/mcp_config.json`, or
`AGENTS.md` it never overwrites the whole file:

1. The existing file is read and parsed.
2. The shared config is **deep-merged** — unrelated user keys and servers are
   preserved; arrays and scalars from the manifest win on conflict.
3. If anything changed, the previous content is copied to `<file>.bak` first.
4. Unchanged files are left byte-for-byte untouched (idempotent installs).

Rules files additionally merge through a managed block
(`<!-- vibestack:managed:start/end -->`) so text users write outside the block
survives future syncs.

## Source of truth

| Concern    | File              | Consumers                                        |
| ---------- | ----------------- | ------------------------------------------------ |
| MCP servers | `vibestack.json`  | `opencode.json`, `.agents/mcp_config.json`, `.cursor/mcp.json` |
| Rules       | `AGENTS.md`       | OpenCode (native), `.agents/rules/architecture.md` |
| Types       | `packages/schema` | CLI, future web/API package                      |

All manifest, MCP, and API shapes are Zod schemas in `packages/schema`,
inferred with `z.infer` — types are never duplicated.

## Notes

- The Antigravity MCP entry uses `{ "type": "http", "url": ... }`; the schema in
  `packages/schema/src/mcp.ts` also accepts `httpUrl` and stdio
  `command`/`args`/`env` spellings, so hand edits in either style validate.
- `packages/web` intentionally has no scripts yet so Turbo skips it until the
  Next.js scaffold lands.
