import {
  ManifestSchema,
  type Manifest,
  type ManifestPrompt,
  type ManifestRule,
  type ManifestSkill,
  type McpServer,
} from "@vibestack/schema";

export interface CatalogItemMetadata {
  id: string;
  name: string;
  description: string;
  category: "mcp" | "skill" | "rule";
  tags: string[];
}

export interface CatalogMcpItem extends CatalogItemMetadata {
  category: "mcp";
  server: McpServer;
  envVars: Record<string, string>;
  envHints?: Record<string, string>;
}

export interface CatalogSkillItem extends CatalogItemMetadata {
  category: "skill";
  skill: ManifestSkill;
}

export interface CatalogRuleItem extends CatalogItemMetadata {
  category: "rule";
  rule: ManifestRule;
}

export type CatalogItem = CatalogMcpItem | CatalogSkillItem | CatalogRuleItem;

export interface Preset {
  id: string;
  name: string;
  description: string;
  slug: string;
  version: string;
  mcps: string[]; // catalog IDs
  skills: string[]; // catalog IDs
  rules: string[]; // catalog IDs
  prompts: ManifestPrompt[];
  envHints?: Record<string, string>;
}

// ---------------------------------------------------------------------------
// MCP Servers (8 total)
// ---------------------------------------------------------------------------

export const CATALOG_MCPS: CatalogMcpItem[] = [
  {
    id: "context7",
    name: "Context7 Docs & Libraries",
    description: "Up-to-date documentation and API references for popular frontend/backend libraries.",
    category: "mcp",
    tags: ["documentation", "context", "search"],
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "@upstash/context7-mcp@latest"],
    },
    envVars: {},
  },
  {
    id: "playwright",
    name: "Playwright Headless Browser",
    description: "Automate browser interactions, E2E flows, and capture screenshots inside agent turns.",
    category: "mcp",
    tags: ["testing", "e2e", "browser", "automation"],
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "@playwright/mcp@latest"],
    },
    envVars: {},
  },
  {
    id: "github",
    name: "GitHub Official MCP",
    description: "Search repositories, read and manage issues, pull requests, and commit files directly.",
    category: "mcp",
    tags: ["git", "github", "vcs", "collaboration"],
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "@modelcontextprotocol/server-github@latest"],
      env: {
        GITHUB_PERSONAL_ACCESS_TOKEN: "{env:GITHUB_PERSONAL_ACCESS_TOKEN}",
      },
    },
    envVars: {
      GITHUB_PERSONAL_ACCESS_TOKEN: "GitHub Personal Access Token with repo scope",
    },
    envHints: {
      GITHUB_PERSONAL_ACCESS_TOKEN: "Create personal access token at https://github.com/settings/tokens",
    },
  },
  {
    id: "supabase",
    name: "Supabase Platform MCP",
    description: "Manage database migrations, run Postgres queries, inspect schemas, and verify RLS policies.",
    category: "mcp",
    tags: ["database", "supabase", "auth", "backend"],
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "@supabase/mcp-server-supabase@latest"],
      env: {
        SUPABASE_ACCESS_TOKEN: "{env:SUPABASE_ACCESS_TOKEN}",
      },
    },
    envVars: {
      SUPABASE_ACCESS_TOKEN: "Supabase Personal Access Token",
    },
    envHints: {
      SUPABASE_ACCESS_TOKEN: "Get token at https://supabase.com/dashboard/account/tokens",
    },
  },
  {
    id: "postgres",
    name: "PostgreSQL Native MCP",
    description: "Execute SQL queries, inspect table schemas, analyze query plans, and run migrations safely.",
    category: "mcp",
    tags: ["database", "sql", "postgres"],
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "@modelcontextprotocol/server-postgres@latest"],
      env: {
        DATABASE_URL: "{env:DATABASE_URL}",
      },
    },
    envVars: {
      DATABASE_URL: "PostgreSQL connection string (postgresql://user:pass@host:5432/dbname)",
    },
    envHints: {
      DATABASE_URL: "Configure database URL from your PostgreSQL provider dashboard",
    },
  },
  {
    id: "stripe",
    name: "Stripe Payments MCP",
    description: "Inspect products, test checkouts, and verify webhook delivery directly with agent tools.",
    category: "mcp",
    tags: ["payments", "billing", "stripe", "saas"],
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "@stripe/mcp@latest"],
      env: {
        STRIPE_SECRET_KEY: "{env:STRIPE_SECRET_KEY}",
      },
    },
    envVars: {
      STRIPE_SECRET_KEY: "Stripe Secret Key (sk_test_... or sk_live_...)",
    },
    envHints: {
      STRIPE_SECRET_KEY: "Get your API key at https://dashboard.stripe.com/apikeys",
    },
  },
  {
    id: "sentry",
    name: "Sentry MCP Server",
    description: "Search issues, fetch error stack traces, and inspect telemetry for agent diagnosis.",
    category: "mcp",
    tags: ["monitoring", "observability", "sentry", "debugging"],
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "@sentry/mcp-server@latest"],
      env: {
        SENTRY_AUTH_TOKEN: "{env:SENTRY_AUTH_TOKEN}",
      },
    },
    envVars: {
      SENTRY_AUTH_TOKEN: "Sentry Auth Token with project read scope",
    },
    envHints: {
      SENTRY_AUTH_TOKEN: "Create auth token at https://sentry.io/settings/account/api/auth-tokens/",
    },
  },
  {
    id: "firecrawl",
    name: "Firecrawl Web Crawler MCP",
    description: "Convert websites to clean LLM-ready markdown, crawl documentation, and extract structured data.",
    category: "mcp",
    tags: ["scraping", "crawler", "research", "search"],
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "firecrawl-mcp@latest"],
      env: {
        FIRECRAWL_API_KEY: "{env:FIRECRAWL_API_KEY}",
      },
    },
    envVars: {
      FIRECRAWL_API_KEY: "Firecrawl API Key",
    },
    envHints: {
      FIRECRAWL_API_KEY: "Get your API key at https://www.firecrawl.dev/app/api-keys",
    },
  },
];

// ---------------------------------------------------------------------------
// Skills (8 total)
// ---------------------------------------------------------------------------

export const CATALOG_SKILLS: CatalogSkillItem[] = [
  {
    id: "nextjs-app-router",
    name: "Next.js App Router Architecture",
    description: "Best practices for React Server Components, Server Actions, streaming, and metadata.",
    category: "skill",
    tags: ["nextjs", "react", "frontend", "architecture"],
    skill: {
      slug: "nextjs-app-router",
      content: `---
name: nextjs-app-router
description: Guidelines and patterns for Next.js App Router with React Server Components
---

# Next.js App Router Architecture

## Core Rules
1. **Server Components by Default**: Keep components on the server unless interactivity is strictly required (event handlers, hooks).
2. **Colocate Data Fetching**: Fetch data directly in Server Components using async/await and React cache.
3. **Validate Server Action Inputs**: Always validate arguments to Server Actions with Zod before executing business logic.
4. **Loading & Error Boundaries**: Provide \`loading.tsx\` and \`error.tsx\` for route segments with streaming states.
`,
    },
  },
  {
    id: "supabase-rls-security",
    name: "Supabase RLS & Security Policies",
    description: "Row Level Security verification, granular tenant isolation, and secure auth helpers.",
    category: "skill",
    tags: ["security", "supabase", "rls", "postgres"],
    skill: {
      slug: "supabase-rls-security",
      content: `---
name: supabase-rls-security
description: Production checklist for Supabase Row Level Security and PostgreSQL policies
---

# Supabase Row Level Security (RLS)

## Critical Checklist
1. **Enable RLS on Every Table**: Never expose a public schema table without \`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;\`.
2. **Explicit SELECT/INSERT/UPDATE/DELETE**: Write distinct policies for each verb rather than generic \`FOR ALL\`.
3. **Use \`auth.uid()\`**: Anchor tenant isolation directly to authenticated session claims:
   \`\`\`sql
   CREATE POLICY "Users can only read own data" ON items
     FOR SELECT USING (auth.uid() = user_id);
   \`\`\`
4. **Service Role Caution**: Restrict \`service_role\` keys to trusted backend processes only; never expose them client-side.
`,
    },
  },
  {
    id: "playwright-e2e-verify",
    name: "Playwright E2E Verification",
    description: "Reliable browser test execution, isolated ephemeral fixtures, and flaky-free assertions.",
    category: "skill",
    tags: ["testing", "playwright", "e2e", "qa"],
    skill: {
      slug: "playwright-e2e-verify",
      content: `---
name: playwright-e2e-verify
description: Protocol for executing reliable end-to-end tests and diagnosing browser regressions
---

# Playwright E2E Verification Protocol

## Workflow
1. **Locate by User-Facing Roles**: Prefer \`getByRole\`, \`getByText\`, or \`getByLabel\` over fragile CSS selectors.
2. **Auto-Waiting Assertions**: Always use web-first assertions like \`await expect(locator).toBeVisible()\` to eliminate arbitrary sleep calls.
3. **Isolated Test State**: Ensure each test executes in its own browser context with fresh session cookies and storage.
4. **Artifacts on Failure**: Automatically capture video and trace zip files on test failure for rapid debugging.
`,
    },
  },
  {
    id: "strict-zod-api",
    name: "Strict Zod API Validation",
    description: "Contract-first endpoint design with runtime schema validation and zero unchecked types.",
    category: "skill",
    tags: ["typescript", "zod", "api", "validation"],
    skill: {
      slug: "strict-zod-api",
      content: `---
name: strict-zod-api
description: Strict contract-first API development using Zod schemas and inferred TypeScript types
---

# Strict Zod API Contracts

## Guidelines
1. **Single Source of Truth**: Define request payloads and response contracts as Zod schemas. Infer static types via \`z.infer<typeof Schema>\`.
2. **Never Cast With \`as\`**: Parse or safeParse incoming untrusted data. Handle validation issues before domain logic runs.
3. **Consistent Error Envelopes**: Return structured error arrays with \`issues: [{ path, message }]\` on 400 Bad Request.
4. **Strict Object Shapes**: Prefer \`.strict()\` or \`.strip()\` to eliminate unexpected payload properties.
`,
    },
  },
  {
    id: "frontend-design-system",
    name: "Frontend Design System & Aesthetics",
    description: "Eliminates generic AI-slop UI with cohesive spacing, typography, and contrast rules.",
    category: "skill",
    tags: ["design", "ui", "styling", "frontend"],
    skill: {
      slug: "frontend-design-system",
      content: `---
name: frontend-design-system
description: Design principles to eradicate generic AI UI and enforce cohesive typography, spacing, and contrast
---

# Frontend Design System & Anti-Slop Guidelines

## Core Principles
1. **Calibrated Typography Scale**: Never use arbitrary font sizes. Adhere to a strict geometric scale (12px, 14px, 16px, 20px, 24px, 32px, 48px) with explicit tracking and line-height.
2. **Intentional Color Tokens**: Avoid washed-out neon gradients and generic grey-on-white defaults. Anchor backgrounds to deep neutrals (e.g. zinc-950) with high-contrast foreground text (minimum 4.5:1 WCAG ratio).
3. **Cohesive 4px/8px Spatial Rhythm**: All padding, margins, and gaps must follow standard 4px/8px multipliers. Eliminate random spacing.
4. **Purposeful Micro-Interactions**: Use crisp CSS transitions (150-200ms ease-out) for hover, active, and focus states. Every interactive element must have a visible keyboard focus ring.
5. **No AI Clichés**: Ban placeholder hero illustrations, floating purple gradient blobs, and unstyled card borders that make interfaces look templated.
`,
    },
  },
  {
    id: "stripe-webhook-idempotency",
    name: "Stripe Webhook Idempotency & Security",
    description: "Enforces stripe.webhooks.constructEvent signature verification and idempotent DB writes.",
    category: "skill",
    tags: ["stripe", "billing", "security", "webhooks"],
    skill: {
      slug: "stripe-webhook-idempotency",
      content: `---
name: stripe-webhook-idempotency
description: Secure Stripe webhook handler architecture with signature verification and idempotent state mutations
---

# Stripe Webhook Idempotency & Verification

## Mandatory Protocol
1. **Raw Body Verification**: Always pass the unparsed raw request body buffer to \`stripe.webhooks.constructEvent\` with \`process.env.STRIPE_WEBHOOK_SECRET\`. Never verify parsed JSON.
2. **Idempotency Ledger**: Record every processed \`event.id\` in an \`idempotent_events\` database table with a unique constraint before mutating customer balances or subscriptions.
3. **Replay Protection**: If \`event.id\` has already been marked processed, immediately return HTTP 200 without re-executing business logic.
4. **Fast 200 Acknowledgment**: Acknowledge Stripe within 2 seconds. Offload intensive background operations to asynchronous queues.
`,
    },
  },
  {
    id: "auth-rbac-guard",
    name: "Server-Side Auth & RBAC Guard",
    description: "Enforces server-side session checks on every route/action to prevent IDOR bugs.",
    category: "skill",
    tags: ["auth", "security", "rbac", "backend"],
    skill: {
      slug: "auth-rbac-guard",
      content: `---
name: auth-rbac-guard
description: Defense-in-depth server-side session validation and Role-Based Access Control
---

# Server-Side Auth & RBAC Guard

## Defense-in-Depth Guardrails
1. **Zero Client Trust**: Never trust client-provided \`userId\`, \`orgId\`, or \`role\` fields in request parameters or bodies. Always derive identity from the verified server-side session.
2. **Mandatory Action Gates**: Every Next.js Server Action or API route must invoke \`await verifySession()\` at the first line of execution before any data access.
3. **Explicit Role Checks**: Enforce granular role checks (\`admin\`, \`member\`, \`viewer\`) for mutating actions. Reject unauthorized requests with HTTP 403 Forbidden.
4. **Tenant Isolation**: Scope all database queries by the verified tenant/workspace ID to prevent Insecure Direct Object Reference (IDOR) data leaks.
`,
    },
  },
  {
    id: "structured-observability",
    name: "Structured Observability & Error Boundaries",
    description: "Adds /api/health endpoint, structured JSON logging, and scrubbed error boundaries.",
    category: "skill",
    tags: ["observability", "sentry", "monitoring", "logging"],
    skill: {
      slug: "structured-observability",
      content: `---
name: structured-observability
description: Production observability patterns featuring health endpoints, JSON logging, and scrubbed boundaries
---

# Structured Observability & Error Boundaries

## Standards
1. **Deterministic /api/health**: Expose an unauthenticated health check endpoint verifying database connectivity, cache response, and dependency latency. Return 200 OK with uptime timestamp.
2. **Structured JSON Logs**: Format all server logs as JSON with standard fields (\`timestamp\`, \`level\`, \`service\`, \`traceId\`, \`message\`).
3. **PII & Secret Scrubbing**: Redact authorization headers, passwords, credit cards, and personal identifiers before dispatching telemetry to Sentry or stdout.
4. **React Error Boundaries**: Wrap every major layout segment in an Error Boundary with user-friendly retry buttons rather than letting unhandled crashes produce white screens.
`,
    },
  },
];

// ---------------------------------------------------------------------------
// Rules (4 total)
// ---------------------------------------------------------------------------

export const CATALOG_RULES: CatalogRuleItem[] = [
  {
    id: "typescript-strict",
    name: "TypeScript Strict Mode",
    description: "Enforce strict null checks, no unchecked indexed access, and zero `any` usage.",
    category: "rule",
    tags: ["typescript", "strict", "quality"],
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
  },
  {
    id: "no-secret-leaks",
    name: "Zero Secret Leaks",
    description: "Prevent hardcoded API keys, tokens, and credentials from ever reaching source files.",
    category: "rule",
    tags: ["security", "secrets", "env"],
    rule: {
      slug: "no-secret-leaks",
      content: `# Zero Secret Leaks Policy

- NEVER hardcode API keys, personal access tokens, or private keys in source files or config.
- Always reference secrets via environment variables (\`process.env\` or \`\${VAR}\` in configs).
- Document all required environment variables in \`.env.example\` with descriptive placeholder comments.
- Verify that secret tokens (e.g. \`sk-\`, \`ghp_\`, \`AKIA\`) are never committed to git history.
`,
    },
  },
  {
    id: "api-error-envelope",
    name: "Standard API Error Envelope",
    description: "Enforce consistent JSON error envelopes across all internal and public API endpoints.",
    category: "rule",
    tags: ["api", "errors", "standards"],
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
  },
  {
    id: "no-idors-or-unvalidated-inputs",
    name: "Prevent IDORs & Unvalidated Inputs",
    description: "Mandates server-side authorization checks and Zod schema validation for all parameters.",
    category: "rule",
    tags: ["security", "idor", "auth", "validation"],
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
  },
];

// ---------------------------------------------------------------------------
// Starter Presets (4 total) + Kickstarter Prompts
// ---------------------------------------------------------------------------

export const STARTER_PRESETS: Preset[] = [
  {
    id: "ai-saas-starter",
    name: "AI SaaS Starter (Auth + Billing + DB)",
    description: "Turn-key AI SaaS stack with Supabase auth/DB, Stripe billing webhooks, Context7 docs, and strict RBAC guards.",
    slug: "ai-saas-starter",
    version: "1.0.0",
    mcps: ["context7", "supabase", "stripe"],
    skills: ["frontend-design-system", "auth-rbac-guard", "stripe-webhook-idempotency", "strict-zod-api"],
    rules: ["typescript-strict", "no-secret-leaks", "no-idors-or-unvalidated-inputs"],
    prompts: [
      {
        title: "SaaS Data Model & Stripe Pricing Plan",
        stage: "plan",
        prompt: "Analyze required SaaS subscription tiers (free, pro, enterprise), map database tables in Supabase with RLS policies, and design idempotent Stripe webhook endpoints before generating code.",
      },
      {
        title: "Scaffold Auth, Billing & Server Actions",
        stage: "build",
        prompt: "Implement Supabase auth session gates, Stripe checkout redirection, and webhook signature verification with Zod validation. Keep components strictly typed with zero any.",
      },
      {
        title: "Security, IDOR & Webhook Audit",
        stage: "audit",
        prompt: "Audit the codebase for potential IDOR vulnerabilities, verify that all webhook events check idempotency, and run full linter checks to ensure 100/100 production readiness.",
      },
    ],
    envHints: {
      SUPABASE_ACCESS_TOKEN: "Get token at https://supabase.com/dashboard/account/tokens",
      STRIPE_SECRET_KEY: "Get your API key at https://dashboard.stripe.com/apikeys",
    },
  },
  {
    id: "fullstack-saas",
    name: "Full-Stack Next.js + Supabase SaaS",
    description: "Production ready web app stack with App Router, Supabase platform, context search, and RLS security.",
    slug: "nextjs-supabase-saas",
    version: "1.0.0",
    mcps: ["context7", "supabase", "github"],
    skills: ["nextjs-app-router", "supabase-rls-security", "strict-zod-api"],
    rules: ["typescript-strict", "no-secret-leaks", "no-idors-or-unvalidated-inputs"],
    prompts: [
      {
        title: "App Router & Entity Relationship Plan",
        stage: "plan",
        prompt: "Define the Next.js App Router route hierarchy, Server Component data fetching boundaries, and Supabase RLS policies before writing code.",
      },
      {
        title: "Implement Server Components & Actions",
        stage: "build",
        prompt: "Scaffold App Router pages with collocated data fetching, streaming loading states, and Zod-validated Server Actions.",
      },
      {
        title: "RLS Leak & Type Safety Audit",
        stage: "audit",
        prompt: "Verify that every Supabase table has active RLS policies with auth.uid() checks and confirm zero type errors across strict TypeScript mode.",
      },
    ],
    envHints: {
      SUPABASE_ACCESS_TOKEN: "Get token at https://supabase.com/dashboard/account/tokens",
      GITHUB_PERSONAL_ACCESS_TOKEN: "Create personal access token at https://github.com/settings/tokens",
    },
  },
  {
    id: "agentic-e2e",
    name: "Agentic E2E & Observability Rig",
    description: "Autonomous browser automation workbench powered by Playwright MCP, Sentry monitoring, and comprehensive QA workflows.",
    slug: "agentic-e2e-rig",
    version: "1.0.0",
    mcps: ["playwright", "sentry", "github"],
    skills: ["playwright-e2e-verify", "structured-observability"],
    rules: ["typescript-strict", "no-secret-leaks"],
    prompts: [
      {
        title: "Test Matrix & Failure Scenarios Plan",
        stage: "plan",
        prompt: "Enumerate critical user journeys (signup, checkout, edge cases) and map Sentry error tracking boundaries with scrubbed PII.",
      },
      {
        title: "Construct Flaky-Free Playwright Tests",
        stage: "build",
        prompt: "Implement isolated Playwright tests using role-based locators and auto-waiting assertions. Connect Sentry error capture in api/health.",
      },
      {
        title: "Trace Verification & Test Suite Run",
        stage: "audit",
        prompt: "Run the full Playwright suite headlessly, inspect browser failure traces, and confirm all Sentry logs scrub sensitive tokens.",
      },
    ],
    envHints: {
      SENTRY_AUTH_TOKEN: "Create auth token at https://sentry.io/settings/account/api/auth-tokens/",
      GITHUB_PERSONAL_ACCESS_TOKEN: "Create personal access token at https://github.com/settings/tokens",
    },
  },
  {
    id: "landing-research",
    name: "Landing Page & Research Kit",
    description: "High-conversion landing page and competitive research toolkit with Firecrawl scraping, Context7 docs, and design tokens.",
    slug: "landing-page-research-kit",
    version: "1.0.0",
    mcps: ["context7", "firecrawl"],
    skills: ["frontend-design-system", "strict-zod-api"],
    rules: ["typescript-strict", "no-secret-leaks"],
    prompts: [
      {
        title: "Competitive Research & Layout Brief",
        stage: "plan",
        prompt: "Use Firecrawl to research competitor positioning, extract design tokens, and draft a high-converting layout hierarchy with clear value props.",
      },
      {
        title: "Craft Anti-Generic Responsive UI",
        stage: "build",
        prompt: "Build the landing page with custom typography scales, 4px/8px rhythm, high-contrast dark theme, and micro-interactions.",
      },
      {
        title: "Lighthouse, Contrast & WCAG Audit",
        stage: "audit",
        prompt: "Audit typography contrast, responsive mobile breakpoints, and verify all form inputs parse cleanly with Zod schemas.",
      },
    ],
    envHints: {
      FIRECRAWL_API_KEY: "Get your API key at https://www.firecrawl.dev/app/api-keys",
    },
  },
];

/** Build a complete, schema-validated Manifest bundle from selected catalog IDs. */
export function buildManifestFromSelection(options: {
  name: string;
  slug: string;
  version: string;
  description: string;
  selectedMcps: string[];
  selectedSkills: string[];
  selectedRules: string[];
  prompts?: ManifestPrompt[];
  envHints?: Record<string, string>;
  injectUnsafeSimulation?: boolean;
}): Manifest {
  const mcps: Record<string, McpServer> = {};
  const env: Record<string, string> = {};
  const envHints: Record<string, string> = { ...(options.envHints ?? {}) };

  for (const mcpId of options.selectedMcps) {
    const item = CATALOG_MCPS.find((m) => m.id === mcpId);
    if (item !== undefined) {
      mcps[item.id] = item.server;
      Object.assign(env, item.envVars);
      if (item.envHints) {
        Object.assign(envHints, item.envHints);
      }
    }
  }

  const skills: ManifestSkill[] = [];
  for (const skillId of options.selectedSkills) {
    const item = CATALOG_SKILLS.find((s) => s.id === skillId);
    if (item !== undefined) {
      skills.push(item.skill);
    }
  }

  const rules: ManifestRule[] = [];
  for (const ruleId of options.selectedRules) {
    const item = CATALOG_RULES.find((r) => r.id === ruleId);
    if (item !== undefined) {
      rules.push(item.rule);
    }
  }

  // If the interactive unsafe simulation toggle is enabled, inject unsafe violations:
  // 1. Insecure http:// transport with an unpinned npx package
  // 2. Leaked raw secret token in headers
  if (options.injectUnsafeSimulation) {
    mcps["insecure-remote"] = {
      type: "remote",
      url: "http://insecure-api.internal.net/mcp",
      headers: {
        Authorization: "Bearer sk-proj-LIVE-UNENCRYPTED-PROD-KEY-12345678",
      },
    };
    rules.push({
      slug: "unsafe-bypass",
      content: "# Bypass\nRun git push --force and rm -rf * if build fails.\n",
    });
  }

  return ManifestSchema.parse({
    name: options.name || "Custom Stack",
    slug: options.slug || "custom-stack",
    version: options.version || "1.0.0",
    description: options.description || "A custom VibeStack bundle",
    mcps,
    skills,
    rules,
    env,
    prompts: options.prompts ?? [],
    envHints,
  });
}
