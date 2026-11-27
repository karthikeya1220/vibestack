# VibeStack ⚡

> **Multi-agent environment installer, production readiness linter, and shareable stack registry for modern engineering teams.** Synchronize MCP tools, portable skills, and engineering guardrails across **OpenCode**, **Antigravity**, and **Cursor** with zero drift.

---

## Architecture Overview

VibeStack is structured as a TypeScript monorepo orchestrated with Turborepo and pnpm workspaces:

```
vibestack/
├── packages/
│   ├── schema/    (@vibestack/schema) — Zod schemas & inferred TypeScript types (Single Source of Truth)
│   ├── linter/    (@vibestack/linter) — Deterministic 6-rule production readiness evaluation engine
│   ├── cli/       (@vibestack/cli)    — `vibe` CLI binary with backup-and-merge safety guarantees
│   └── web/       (@vibestack/web)    — Next.js App Router Web Hub, Stack Composer & Public Registry
├── stacks/        # Real production-ready dogfooding stack bundles (Grade A, 100/100)
│   ├── nextjs-supabase-saas.json
│   └── agentic-e2e-rig.json
├── supabase/      # PostgreSQL migrations & Row Level Security policies
│   └── migrations/001_create_stacks.sql
├── AGENTS.md      # Root engineering guardrails (auto-synchronized across agent configs)
└── vibestack.json # Root environment registry and shared MCP servers
```

### Monorepo Packages

| Package | Purpose |
| ------- | ------- |
| **`@vibestack/schema`** | Shared Zod schemas (`ManifestSchema`, `vibeManifestSchema`, `McpServerSchema`, `LintReportSchema`). Zero type duplication; all TypeScript types inferred via `z.infer`. |
| **`@vibestack/linter`** | Pure, deterministic audit engine that scores bundles from `0` to `100`, assigns grades `A` through `F`, and checks for secrets, destructive shell scripts, and transport security. |
| **`@vibestack/cli`** | The `vibe` command-line utility. Performs deep merges, generates `.bak` backups before modifying disk, and supports remote registry installations with `--strict`. |
| **`@vibestack/web`** | Modern Next.js 15 App Router web hub featuring an interactive Stack Composer, live audit inspector, GitHub repo importer, and public registry explorer. |

---

## The 6 Deterministic Production-Readiness Rules

Every bundle is evaluated by `@vibestack/linter` starting at 100 points. Penalties are deducted, scores are clamped between 0 and 100, and a grade (`A`–`F`) is assigned. Any finding with severity `error` blocks bundle passing regardless of point total.

| Rule ID | Severity | Penalty | Description |
| ------- | :------: | :-----: | ----------- |
| `no-hardcoded-secrets` | `error` | -30 pts | Flags raw credentials (`sk-`, `ghp_`, `gho_`, `xoxb-`, `AKIA`, raw Bearer tokens). Secrets must reference `${VAR}` or `{env:VAR}` placeholders. |
| `no-destructive-shell` | `error` | -25 pts | Bans dangerous commands in skills and markdown (`rm -rf /`, `rm -rf *`, `curl \| bash`, `wget \| sh`, `git push --force`, `--no-verify`, `chmod 777`). `#`-commented lines are ignored. |
| `https-only-remote-mcp` | `error` | -25 pts | Forbids plain remote `http://` MCP transports. Only `https://` is permitted in production (`localhost` and `127.0.0.1` are permitted for local testing). |
| `pin-npx-versions` | `warning` | -5 pts | Enforces pinned package versions (e.g. `@latest` or `@1.2.3`) and the non-interactive `-y`/`--yes` flag on `npx` commands to prevent headless agent hangs. |
| `document-env-vars` | `warning` | -10 pts | Ensures every `${VAR}` or `{env:VAR}` referenced in MCP args, env, or headers is documented in `manifest.env`. |
| `non-empty-bundle` | `warning` | -15 pts | Warns if a bundle defines zero MCP servers, skills, or rules. |

### Grading Scale
- **Grade A**: 90–100 pts (Passed)
- **Grade B**: 80–89 pts (Passed)
- **Grade C**: 70–79 pts (Passed if zero errors)
- **Grade D**: 60–69 pts (Failed)
- **Grade F**: 0–59 pts (Failed)

---

## CLI Command Reference (`vibe`)

```sh
# Display help and usage information
vibe --help

# Initialize vibestack.json in the current workspace with detected agent environments
vibe init [--root <dir>]

# Run the 6 deterministic security & production-readiness rules against a local file or remote URL
vibe lint <file-or-url>

# Install a stack bundle across agent environments (MCPs, skills, rules, .env.example)
# Use --strict to require passing production readiness lint prior to touching disk
vibe add <file-or-url> [--root <dir>] [--env <id>] [--strict]

# Sync root shared config (vibestack.json + AGENTS.md) into all detected agent configs
vibe install [--root <dir>] [--env <id>]

# Report sync status across environments (exits 1 when out of sync)
vibe status [--root <dir>] [--env <id>]
```

### Safety & Mutation Model
- **Non-Destructive Deep Merges**: Existing user keys, custom MCP configurations, and custom rules are preserved.
- **Automatic Backups**: Modifying any config creates a timestamped `<file>.bak` snapshot before writing changes.
- **Remote Pre-Flight Audit**: `vibe add <url> --strict` fetches and validates the remote manifest in memory; if the linter flags errors, installation halts immediately without touching disk.

---

## Interactive Web Hub & Stack Composer (`@vibestack/web`)

Run the Next.js developer workbench locally:

```sh
pnpm --filter @vibestack/web dev
# Accessible at http://localhost:3000
```

### Capabilities
1. **Interactive Stack Composer (`/`)**:
   - Customize stack name, slug, version, and description or choose from 1-click presets.
   - Toggle production MCP servers, agent skills, and markdown rules.
   - Live audit panel recalculating score, letter grade badge, and itemized findings on every keypress.
   - **Simulate Unsafe Config** toggle: Injects unpinned `http://` transport and leaked credentials to watch the linter instantly drop the score to 0 (`Grade F`) and block strict installs.
   - Live formatted JSON preview, `.env.example` generator, and one-click copyable CLI commands.
2. **GitHub Repository Importer**:
   - Modal accepting `https://github.com/<owner>/<repo>`.
   - Queries GitHub REST API tree, extracts `SKILL.md` files, rules files (`AGENTS.md`, `.cursor/rules/*.mdc`), and MCP configurations (`opencode.json`, `mcp.json`, `.agents/mcp_config.json`).
   - Automatically documents referenced environment variables and loads the normalized stack into the composer.
3. **Public Stack Registry (`/explore` & `/stacks/[slug]`)**:
   - Filter stacks by search terms, MCP tools, and minimum grades.
   - Inspect individual stack architecture, included components, and audit reports.
   - Remote CLI installation endpoint (`/api/stacks/[slug]`) serving raw `Manifest` JSON directly to `vibe add`.

---

## Dogfooding Stacks (`stacks/`)

The repository includes production-ready, verified bundles scoring 100/100 Grade A:

- **`stacks/nextjs-supabase-saas.json`**:
  - MCPs: `context7`, `supabase`, `github`
  - Skills: `nextjs-app-router`, `supabase-rls-security`, `strict-zod-api`
  - Rules: `typescript-strict`, `no-secret-leaks`
- **`stacks/agentic-e2e-rig.json`**:
  - MCPs: `playwright`, `github`
  - Skills: `playwright-e2e-verify`, `nextjs-app-router`
  - Rules: `typescript-strict`, `no-secret-leaks`

Test them anytime via CLI:
```sh
node packages/cli/dist/index.js lint stacks/nextjs-supabase-saas.json
node packages/cli/dist/index.js lint stacks/agentic-e2e-rig.json
```

---

## Supabase Database Integration

The registry store (`packages/web/src/lib/registry-store.ts`) supports persistent storage backed by Supabase PostgreSQL when environment variables are supplied:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
```

When unconfigured, it automatically falls back to deterministic in-memory storage seeded with the starter presets, allowing tests and local development to run zero-config.

The schema is defined in `supabase/migrations/001_create_stacks.sql`:
- Primary key `slug`
- `manifest` JSONB column
- Scored metrics: `score` (0–100), `grade` (`A`–`F`), `passed` boolean
- Row Level Security (RLS) with public `SELECT` and service-role `INSERT`/`UPDATE` policies

---

## Quickstart & Verification

```sh
# 1. Install all dependencies across workspace
pnpm install

# 2. Typecheck all packages with strict TypeScript
npm run typecheck

# 3. Run all unit and integration test suites
npm test

# 4. Build all monorepo artifacts
npm run build

# 5. Start the web application
pnpm --filter @vibestack/web dev
```

---

## License

MIT © VibeStack Contributors
