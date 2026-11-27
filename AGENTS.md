# VibeStack Engineering Guardrails

## Architecture & Monorepo Rules
- This is a TypeScript monorepo (`packages/schema`, `packages/cli`, `packages/web`).
- NEVER duplicate types. All manifest, MCP, and API shapes MUST be defined as Zod schemas in `packages/schema` and inferred via `z.infer`.
- Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`). Never use `any`.

## CLI Safety Rules (`packages/cli`)
- When modifying user config files (`opencode.json`, `.agents/mcp_config.json`, `AGENTS.md`), NEVER overwrite the entire file. Always read, deep-merge, preserve existing user keys, and create a `.bak` backup before writing.
- Every CLI adapter (OpenCode, Antigravity, Cursor) must implement the `EnvironmentAdapter` interface and have unit tests using temp directories (`fs.mkdtemp`).

## Verification Workflow
- Before finishing any task, run `npm run typecheck` and `npm test` across affected packages.
