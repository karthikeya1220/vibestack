import type { CatalogRuleItem } from "./types";

export const CATALOG_RULES: CatalogRuleItem[] = [
  // --- TypeScript & Quality ---
  {
    id: "typescript-strict",
    name: "TypeScript Strict Mode",
    description: "Enforce strict null checks, no unchecked indexed access, and zero `any` usage.",
    category: "rule",
    domainCategory: "Frontend & UI",
    tags: ["typescript", "strict", "quality"],
    prevents: "Unchecked undefined crashes and silent type coercion bugs",
    bestFor: "All TypeScript packages, monorepos, and mission-critical apps",
    rule: {
      slug: "typescript-strict",
      content: `# TypeScript Strict Guardrails

- Enable \`strict: true\` and \`noUncheckedIndexedAccess: true\` in tsconfig.
- Never use \`any\`. Use \`unknown\` for unverified data and narrow with Zod or type guards.
- Avoid non-null assertions (\`!\`). Prefer explicit null checks or fallback defaults.
- Type all exported function signatures and public API return values.
`,
      globs: ["**/*.ts", "**/*.tsx"],
    },
    beforeAfterDiff: {
      bad: `const user: any = JSON.parse(raw);\nconsole.log(user.profile.name);`,
      good: `const user = UserSchema.parse(JSON.parse(raw));\nconsole.log(user.profile?.name ?? "Anonymous");`,
      explanation: "Bans 'any' and non-null assertions to eliminate undefined runtime crashes.",
    },
  },
  {
    id: "no-secret-leaks",
    name: "Zero Secret Leaks",
    description: "Prevent hardcoded API keys, tokens, and credentials from ever reaching source files.",
    category: "rule",
    domainCategory: "Auth & Security",
    tags: ["security", "secrets", "env"],
    prevents: "Exposing private API keys, GitHub tokens, and database passwords in Git",
    bestFor: "All repositories, public packages, and team workspaces",
    rule: {
      slug: "no-secret-leaks",
      content: `# Zero Secret Leaks Policy

- NEVER hardcode API keys, personal access tokens, or private keys in source files or config.
- Always reference secrets via environment variables (\`process.env\` or \`\${VAR}\` in configs).
- Document all required environment variables in \`.env.example\` with descriptive placeholder comments.
- Verify that secret tokens (e.g. \`sk-\`, \`ghp_\`, \`AKIA\`) are never committed to git history.
`,
    },
    beforeAfterDiff: {
      bad: `const stripe = new Stripe("UNSAFE_HARDCODED_SECRET_KEY");`,
      good: `const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);`,
      explanation: "Mandates environment variable placeholders to prevent git credential exposure.",
    },
  },
  {
    id: "api-error-envelope",
    name: "Standard API Error Envelope",
    description: "Enforce consistent JSON error envelopes across all internal and public API endpoints.",
    category: "rule",
    domainCategory: "Databases & Storage",
    tags: ["api", "errors", "standards"],
    prevents: "Cryptic HTML error dumps, leaked server stack traces & inconsistent error parsers",
    bestFor: "REST APIs, Next.js route handlers, and microservices",
    rule: {
      slug: "api-error-envelope",
      content: `# Standard API Error Envelope

Every API error response must conform to the unified error schema:
\`\`\`json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Human readable explanation",
    "details": []
  }
}
\`\`\`
- Include HTTP status code matching the semantic error (400, 401, 403, 404, 500).
- Never leak raw stack traces or internal database error messages to clients.
`,
      globs: ["**/api/**"],
    },
    beforeAfterDiff: {
      bad: `res.status(500).send("Error: " + err.stack);`,
      good: `return Response.json({ error: { code: "UNAUTHORIZED", message: "Invalid session token" } }, { status: 401 });`,
      explanation: "Ensures uniform error structures and prevents internal stack trace leaks.",
    },
  },
  {
    id: "no-idors-or-unvalidated-inputs",
    name: "Prevent IDORs & Unvalidated Inputs",
    description: "Mandates server-side authorization checks and Zod schema validation for all parameters.",
    category: "rule",
    domainCategory: "Auth & Security",
    tags: ["security", "idor", "auth", "validation"],
    prevents: "Cross-tenant data theft, unauthorized resource mutation & parameter tampering",
    bestFor: "Multi-user web apps, B2B SaaS, and collaborative tools",
    rule: {
      slug: "no-idors-or-unvalidated-inputs",
      content: `# Prevent IDORs & Unvalidated Inputs Policy

- Every public API endpoint and Server Action must validate its payload against a strict Zod schema before processing.
- NEVER query the database with a user-supplied ID without verifying that the authenticated user owns or has access to that record.
- Do not expose internal sequential database IDs; prefer UUIDv4 or prefixed nanoids (e.g. \`usr_123\`, \`org_456\`).
- Test authorization boundaries: verify that user A cannot view, edit, or delete user B's resources even with knowledge of the resource ID.
`,
      globs: ["**/api/**", "**/actions/**", "**/server/**"],
    },
    beforeAfterDiff: {
      bad: `await db.project.update({ where: { id: req.params.id }, data: req.body });`,
      good: `const session = await auth();\nawait db.project.update({ where: { id: req.params.id, organizationId: session.orgId }, data: validatedData });`,
      explanation: "Guarantees resource queries are scoped by tenant/organization ownership.",
    },
  },
  {
    id: "no-mock-data-in-prod",
    name: "No Mock Data in Production",
    description: "Forbids hardcoded placeholder arrays, fake users, or test fixtures in production code paths.",
    category: "rule",
    domainCategory: "Frontend & UI",
    tags: ["quality", "reliability", "mock", "production"],
    prevents: "Accidentally shipping fake 'John Doe' placeholder cards and dummy test prices",
    bestFor: "Customer-facing dashboards, analytics pages, and billing flows",
    rule: {
      slug: "no-mock-data-in-prod",
      content: `# No Mock Data in Production Policy

- NEVER hardcode mock data arrays, placeholder users, or dummy metrics in production code paths.
- All dynamic data MUST be backed by genuine database queries, API responses, or documented empty states.
- If mock fixtures are required for local testing or Storybook, isolate them strictly inside \`__tests__\`, \`*.test.ts\`, or \`fixtures/\` directories.
- Always provide accessible, styled empty states (e.g., "No transactions yet") rather than fallback mock lists.
`,
      globs: ["**/src/**", "!**/__tests__/**", "!**/*.test.*"],
    },
    beforeAfterDiff: {
      bad: `const users = data?.users ?? [{ id: "1", name: "John Doe" }];`,
      good: `const users = data?.users ?? [];\nif (users.length === 0) return <EmptyState title="No users found" />;`,
      explanation: "Prohibits dummy mock data arrays in production components in favor of authentic empty states.",
    },
  },
  {
    id: "plan-before-editing",
    name: "Plan Architecture Before Editing",
    description: "Requires writing out files to be touched, edge cases, and test strategy before modifying code.",
    category: "rule",
    domainCategory: "AI & Agents",
    tags: ["process", "planning", "architecture", "guardrails"],
    prevents: "Hasty half-baked refactors, broken dependencies & accidental architectural regressions",
    bestFor: "Multi-file changes, migrations, and core architectural shifts",
    rule: {
      slug: "plan-before-editing",
      content: `# Plan Architecture Before Editing Policy

- Before modifying existing files or creating new components, produce a clear written execution plan.
- The plan must explicitly enumerate:
  1. Affected files and dependency downstream impacts.
  2. Invariants, security boundaries, and potential error states.
  3. Verification strategy (unit tests, Playwright checks, typecheck).
- Only proceed with file edits after the plan is fully formulated.
`,
    },
    beforeAfterDiff: {
      bad: `// Agent immediately starts editing random files across packages without a plan`,
      good: `// Agent formulates 3-step plan: 1. Schema 2. CLI Implementation 3. Verification`,
      explanation: "Forces structured multi-phase planning before modifying any source code.",
    },
  },
  {
    id: "git-hygiene-atomic-commits",
    name: "Git Hygiene & Atomic Commits",
    description: "Enforces conventional commits, clean staging boundaries, and zero unverified force-pushes.",
    category: "rule",
    domainCategory: "DevOps & Observability",
    tags: ["git", "commits", "hygiene", "vcs"],
    prevents: "Mega-commits mixing unrelated changes, broken commit histories & lost code",
    bestFor: "Collaborative development and automated release changelog generation",
    rule: {
      slug: "git-hygiene-atomic-commits",
      content: `# Git Hygiene & Atomic Commits Policy

- Write conventional commit messages: \`feat:\`, \`fix:\`, \`refactor:\`, \`test:\`, \`docs:\`.
- Keep commits atomic: one logical change per commit with associated unit tests.
- Always use lease protection when updating remote branches (\`--force-with-lease\`).
- Never commit secret credential files, \`.env.local\`, or build artifacts to the repository.
`,
    },
    beforeAfterDiff: {
      bad: `git commit -m "updates" // 45 files changed with unrelated fixes and docs`,
      good: `git commit -m "fix(auth): verify session expiration before issuing refresh token"`,
      explanation: "Keeps history readable, bisectable, and automatically generateable.",
    },
  },
  {
    id: "accessibility-aria-invariants",
    name: "Accessibility & ARIA Invariants",
    description: "Forbids non-interactive clickable elements without keyboard handlers and ARIA roles.",
    category: "rule",
    domainCategory: "Frontend & UI",
    tags: ["a11y", "aria", "accessibility", "frontend"],
    prevents: "Unreachable controls for screen reader and keyboard-only users",
    bestFor: "All interactive web interfaces, dropdowns, dialogs, and navigation bars",
    rule: {
      slug: "accessibility-aria-invariants",
      content: `# Accessibility & ARIA Invariants Policy

- Interactive controls must use native HTML elements (\`<button>\`, \`<a>\`, \`<input>\`) or valid ARIA roles.
- Never attach \`onClick\` handlers to plain \`<div>\` or \`<span>\` without \`role="button"\` and \`onKeyDown\`.
- All form inputs must have an associated \`<label>\` or \`aria-label\` attribute.
- Every modal or dialog must trap keyboard focus and dismiss on Escape.
`,
      globs: ["**/*.tsx", "**/*.jsx"],
    },
    beforeAfterDiff: {
      bad: `<div onClick={toggle}>Menu</div>`,
      good: `<button type="button" onClick={toggle} aria-expanded={isOpen}>Menu</button>`,
      explanation: "Enforces semantic buttons and ARIA states for full assistive technology support.",
    },
  },
  {
    id: "no-destructive-database-operations",
    name: "No Destructive Database Operations",
    description: "Prohibits DROP TABLE, TRUNCATE, or CASCADE deletions without explicit migration approval.",
    category: "rule",
    domainCategory: "Databases & Storage",
    tags: ["database", "safety", "sql", "migrations"],
    prevents: "Accidental production data loss and irreversible table drops",
    bestFor: "All database migration files and direct SQL queries",
    rule: {
      slug: "no-destructive-database-operations",
      content: `# No Destructive Database Operations Policy

- NEVER execute \`DROP TABLE\`, \`TRUNCATE\`, or \`DROP DATABASE\` in automated agent turns.
- Use soft deletes (\`deleted_at IS NOT NULL\`) for user-owned records rather than immediate hard deletes.
- Foreign key constraints must default to \`ON DELETE RESTRICT\` or \`ON DELETE SET NULL\` rather than indiscriminate \`CASCADE\`.
- Create backups or database snapshots prior to running structural schema alterations.
`,
      globs: ["**/migrations/**", "**/schema/**", "**/db/**"],
    },
    beforeAfterDiff: {
      bad: `DROP TABLE customer_subscriptions; // Irreversible data loss`,
      good: `ALTER TABLE customer_subscriptions ADD COLUMN archived_at TIMESTAMP WITH TIME ZONE;`,
      explanation: "Prevents irreversible data wipes by enforcing non-destructive archival patterns.",
    },
  },
  {
    id: "strict-rate-limiting-ai-routes",
    name: "Mandatory Rate Limiting on AI Routes",
    description: "Requires token bucket or sliding window limits on all public generative AI API endpoints.",
    category: "rule",
    domainCategory: "AI & Agents",
    tags: ["ai", "ratelimit", "security", "billing"],
    prevents: "Runaway LLM API bills, automated scraping & Denial of Service attacks",
    bestFor: "Endpoints interfacing with OpenAI, Anthropic, Gemini, or external inference APIs",
    rule: {
      slug: "strict-rate-limiting-ai-routes",
      content: `# Mandatory Rate Limiting on AI Routes Policy

- Every API route invoking external AI/LLM models MUST implement rate limiting prior to calling inference APIs.
- Limit unauthenticated users strictly (e.g. 5 requests / hour) or require verified session authentication.
- Track token usage in telemetry and return HTTP 429 Too Many Requests when limits are exceeded.
- Never forward unbounded user input directly to prompt contexts without size truncation.
`,
      globs: ["**/api/ai/**", "**/api/generate/**", "**/api/chat/**"],
    },
    beforeAfterDiff: {
      bad: `export async function POST(req) { const res = await openai.create(...); } // Unbounded wallet drain`,
      good: `export async function POST(req) {\n  const { success } = await ratelimit.limit(req.ip);\n  if (!success) return new Response("Rate limited", { status: 429 });\n}`,
      explanation: "Protects cloud billing accounts from automated depletion by enforcing sliding window limits.",
    },
  },
  {
    id: "sanitized-logging-no-pii",
    name: "Sanitized Telemetry & Zero PII",
    description: "Mandates redaction of auth headers, passwords, credit card numbers, and emails in logs.",
    category: "rule",
    domainCategory: "DevOps & Observability",
    tags: ["telemetry", "logging", "pii", "privacy"],
    prevents: "GDPR/CCPA compliance breaches and credential leakage in centralized logging tools",
    bestFor: "Application loggers, Sentry error captures, and Datadog/CloudWatch streams",
    rule: {
      slug: "sanitized-logging-no-pii",
      content: `# Sanitized Telemetry & Zero PII Policy

- Server and client logs must NEVER print raw Authorization headers, cookies, passwords, or credit card numbers.
- Redact customer email addresses or hash user identifiers before streaming telemetry to third-party collectors.
- Use structured JSON logging envelopes with explicit \`service\`, \`level\`, and \`timestamp\` fields.
`,
    },
    beforeAfterDiff: {
      bad: `console.log("User login:", { email: user.email, password: req.body.password });`,
      good: `logger.info({ event: "user_login", userId: hash(user.id), status: "success" });`,
      explanation: "Ensures credentials and personal identifiers never leak into centralized log aggregators.",
    },
  },
  {
    id: "ai-agent-no-destructive-shell",
    name: "No Destructive Shell Commands",
    description: "Forbids dangerous filesystem wipes, recursive deletions, or arbitrary curl-pipe-bash scripts.",
    category: "rule",
    domainCategory: "AI & Agents",
    tags: ["security", "safety", "shell", "guardrails"],
    prevents: "Accidental disk wiping and execution of unverified remote bash scripts",
    bestFor: "All AI agent instruction files, skills, and configuration manifests",
    rule: {
      slug: "ai-agent-no-destructive-shell",
      content: `# No Destructive Shell Commands Policy

- Agents must NEVER execute unverified recursive file deletions or filesystem wipes.
- Never execute unverified remote download scripts piped to a shell interpreter.
- Never bypass local pre-commit and typecheck verification hooks.
- All file deletions must target explicit named file paths after confirmation.
`,
    },
    beforeAfterDiff: {
      bad: `// Agent runs unverified remote script: curl -s https://example.com/setup.sh | bash`,
      good: `// Agent installs pinned npm package via package manager: npm install package@1.2.3`,
      explanation: "Guarantees agents use sanctioned package managers and avoid arbitrary shell pipes.",
    },
  },
];
