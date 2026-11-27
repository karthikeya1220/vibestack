---
name: add-cli-command
description: Standard workflow for adding a new subcommand to packages/cli with schema validation and temp-dir integration tests
---

# Add CLI Command

Use this workflow whenever adding a subcommand to `@vibestack/cli`.

## Rules

1. **Validate all inputs with `@vibestack/schema`.**
   - Define flags/args as Zod schemas in `packages/schema` and infer types with
     `z.infer`. Never hand-roll ad-hoc parsing for domain values and never use `any`.
   - Reject invalid input by throwing `CliError` with a message that lists the
     accepted values.

2. **Every file mutation goes through a backup-and-merge helper.**
   - JSON config files: `mergeJsonConfig` (deep-merge, preserves unrelated user keys).
   - Rules files: `syncRulesFile` (managed-block merge for Markdown).
   - Never call `writeFile` on a user config directly. The helper must
     read → merge → copy to `<file>.bak` → write, and return a `FileOutcome`
     (`created` | `updated` | `unchanged`).

3. **Every new command ships a Vitest integration test running in `os.tmpdir()`.**
   - Create the fixture root with
     `fs.mkdtemp(path.join(os.tmpdir(), "vibestack-"))` — never inside the repo.
   - Exercise the command end-to-end and assert outcomes, preserved user keys,
     and backup file contents.

## Checklist

- [ ] Input schema added to `packages/schema` with a unit test
- [ ] Command wired in `src/main.ts` and documented in `--help`
- [ ] Mutations only via `mergeJsonConfig` / `syncRulesFile`
- [ ] Integration test using `fs.mkdtemp` in `os.tmpdir()`
- [ ] `npm run typecheck` and `npm test` pass
