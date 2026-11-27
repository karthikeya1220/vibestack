---
name: Verification Workflow
description: Run VibeStack's typecheck and test suite across affected packages before finishing any task. Use when a change to packages/schema, packages/cli, or shared config is complete and needs verification.
---

# Verification Workflow

Run this before declaring any task in this repository done.

## Steps

1. From the repository root, run the full typecheck:

   ```sh
   npm run typecheck
   ```

   This runs `turbo run typecheck`, which builds `@vibestack/schema` first and
   then typechecks every package with `strict: true` and
   `noUncheckedIndexedAccess: true`.

2. Run the test suite:

   ```sh
   npm test
   ```

   This runs `turbo run test` (schema unit tests plus the CLI adapter tests,
   which exercise temp directories created with `fs.mkdtemp`).

3. If you changed build output or package entrypoints, also run:

   ```sh
   npm run build
   ```

## Rules

- Both commands must pass before the task is considered complete.
- Never weaken `tsconfig.base.json` (strict mode, `noUncheckedIndexedAccess`,
  `moduleResolution: bundler`) to make a failure go away.
- Never use `any`; prefer `unknown` with narrowing, or a Zod schema in
  `packages/schema`.
- If a test failure is caused by a config file the CLI manages
  (`opencode.json`, `.agents/mcp_config.json`, `AGENTS.md`), fix the source of
  truth (`vibestack.json` or `AGENTS.md`) and re-run `vibe install` instead of
  hand-editing generated entries.
