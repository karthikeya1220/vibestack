import {
  ManifestSchema,
  type Manifest,
  type ManifestPrompt,
  type ManifestRule,
  type ManifestSkill,
  type McpServer,
} from "@vibestack/schema";

export interface BeforeAfterSnippet {
  bad: string;
  good: string;
  explanation?: string;
}

export interface CatalogItemMetadata {
  id: string;
  name: string;
  description: string;
  category: "mcp" | "skill" | "rule";
  tags: string[];
  tokenWeight?: string;
  prevents?: string;
  bestFor?: string;
  beforeAfterDiff?: BeforeAfterSnippet;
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
// MCP Servers (12 total)
// ---------------------------------------------------------------------------

export const CATALOG_MCPS: CatalogMcpItem[] = [
  {
    id: "context7",
    name: "Context7 Docs & Libraries",
    description: "Up-to-date documentation and API references for popular frontend/backend libraries.",
    category: "mcp",
    tags: ["documentation", "context", "search"],
    tokenWeight: "~2,500 tokens",
    prevents: "Hallucinated or deprecated library APIs & syntax",
    bestFor: "Next.js App Router, Tailwind v4, ORM & third-party SDK lookups",
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "@upstash/context7-mcp@latest"],
    },
    envVars: {},
    beforeAfterDiff: {
      bad: `// Agent hallucinating non-existent SDK method or deprecated options\nimport { createClient } from "some-sdk";\nconst client = createClient({ legacyFlag: true });\nawait client.doMagicThing(); // TypeError: client.doMagicThing is not a function`,
      good: `// Agent fetches verified, live type definitions & docs via Context7\nimport { createClient } from "some-sdk";\nconst client = createClient();\nawait client.execute({ verifiedOption: true });`,
      explanation: "Context7 supplies verified library signatures so agents stop hallucinating non-existent SDK methods.",
    },
  },
  {
    id: "playwright",
    name: "Playwright Headless Browser",
    description: "Automate browser interactions, E2E flows, and capture screenshots inside agent turns.",
    category: "mcp",
    tags: ["testing", "e2e", "browser", "automation"],
    tokenWeight: "~2,800 tokens",
    prevents: "Shipping broken UI flows, silent 500 errors & broken forms",
    bestFor: "Full visual E2E verification, signup flows & screen validation",
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "@playwright/mcp@latest"],
    },
    envVars: {},
    beforeAfterDiff: {
      bad: `// Agent writes code and assumes it works without testing\nexport function CheckoutModal() {\n  return <button onClick={() => undefinedVar.pay()}>Pay</button>;\n  // Runtime crash on click in production\n}`,
      good: `// Agent runs headless browser session via Playwright MCP to verify\ntest("completes checkout without crash", async ({ page }) => {\n  await page.goto("/checkout");\n  await page.getByRole("button", { name: "Pay" }).click();\n  await expect(page.getByText("Success")).toBeVisible();\n});`,
      explanation: "Playwright verifies user interactions end-to-end so broken buttons never reach production.",
    },
  },
  {
    id: "github",
    name: "GitHub Official MCP",
    description: "Search repositories, read and manage issues, pull requests, and commit files directly.",
    category: "mcp",
    tags: ["git", "github", "vcs", "collaboration"],
    tokenWeight: "~2,400 tokens",
    prevents: "Drift between git history, issue tracker & agent workspace",
    bestFor: "Automated PR reviews, bug triage & branch management",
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
    beforeAfterDiff: {
      bad: `// Agent blind to issue specifications or existing PR comments\n// Merges conflicting code or duplicates existing PRs`,
      good: `// Agent queries GitHub MCP directly for exact issue spec and branches\nconst issue = await github.getIssue({ owner, repo, issue_number: 42 });\n// Creates targeted branch and links PR automatically`,
      explanation: "GitHub MCP connects the agent directly to issues and PRs without context switching.",
    },
  },
  {
    id: "supabase",
    name: "Supabase Platform MCP",
    description: "Manage database migrations, run Postgres queries, inspect schemas, and verify RLS policies.",
    category: "mcp",
    tags: ["database", "supabase", "auth", "backend"],
    tokenWeight: "~2,600 tokens",
    prevents: "Unapplied database migrations, schema drift & missing RLS",
    bestFor: "Postgres schema inspection, auth setup & edge function sync",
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
    beforeAfterDiff: {
      bad: `// Code queries table with assumed columns that do not exist\nconst { data } = await supabase.from("profiles").select("avatarUrl");\n// Fails: column 'avatarUrl' does not exist (it's avatar_url)`,
      good: `// Agent inspects live Supabase table schema first via MCP\nconst { data } = await supabase.from("profiles").select("avatar_url");\n// Verified column types and foreign key constraints`,
      explanation: "Supabase MCP allows the agent to inspect live schemas before generating queries.",
    },
  },
  {
    id: "postgres",
    name: "PostgreSQL Native MCP",
    description: "Execute SQL queries, inspect table schemas, analyze query plans, and run migrations safely.",
    category: "mcp",
    tags: ["database", "sql", "postgres"],
    tokenWeight: "~2,500 tokens",
    prevents: "Slow unindexed queries, syntax errors & faulty migrations",
    bestFor: "Self-hosted Postgres, Neon, Timescale, and complex SQL plans",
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
    beforeAfterDiff: {
      bad: `// Unindexed full table scan on 500k rows in production\nSELECT * FROM transactions WHERE user_id = $1 ORDER BY created_at DESC;`,
      good: `// Agent checks EXPLAIN plan via Postgres MCP & generates index\nCREATE INDEX CONCURRENTLY idx_transactions_user_created \n  ON transactions (user_id, created_at DESC);`,
      explanation: "Postgres MCP gives agents real EXPLAIN plans to detect missing indexes before deployment.",
    },
  },
  {
    id: "stripe",
    name: "Stripe Payments MCP",
    description: "Inspect products, test checkouts, and verify webhook delivery directly with agent tools.",
    category: "mcp",
    tags: ["payments", "billing", "stripe", "saas"],
    tokenWeight: "~2,500 tokens",
    prevents: "Broken checkout sessions, price ID mismatch & failed webhook delivery",
    bestFor: "SaaS subscriptions, one-time checkouts, and customer portal testing",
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
    beforeAfterDiff: {
      bad: `// Hardcoded invalid price ID leading to broken checkout\nconst session = await stripe.checkout.sessions.create({\n  line_items: [{ price: "price_fake_123", quantity: 1 }],\n  mode: "subscription",\n});`,
      good: `// Agent lists active Stripe products & prices via MCP before coding\nconst session = await stripe.checkout.sessions.create({\n  line_items: [{ price: verifiedPriceId, quantity: 1 }],\n  mode: "subscription",\n  success_url: "\${origin}/success?session_id={CHECKOUT_SESSION_ID}",\n});`,
      explanation: "Stripe MCP verifies product IDs, test clock simulation, and webhook events inside agent turns.",
    },
  },
  {
    id: "sentry",
    name: "Sentry MCP Server",
    description: "Search issues, fetch error stack traces, and inspect telemetry for agent diagnosis.",
    category: "mcp",
    tags: ["monitoring", "observability", "sentry", "debugging"],
    tokenWeight: "~2,300 tokens",
    prevents: "Blind guesswork when debugging production exceptions & crashes",
    bestFor: "Automated bug reproduction, stack trace analysis & telemetry",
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
    beforeAfterDiff: {
      bad: `// Developer pastes partial stack trace from user report into chat\n// Agent guesses causes without full frame context, breadcrumbs, or tags`,
      good: `// Agent fetches exact exception with breadcrumbs and culprit commit\nconst issue = await sentry.getIssue({ issueId: "PROJ-102" });\n// Pinpoints exact file, line, and state triggering the error`,
      explanation: "Sentry MCP provides exact production crash traces and user breadcrumbs to fix bugs on first try.",
    },
  },
  {
    id: "firecrawl",
    name: "Firecrawl Web Crawler MCP",
    description: "Convert websites to clean LLM-ready markdown, crawl documentation, and extract structured data.",
    category: "mcp",
    tags: ["scraping", "crawler", "research", "search"],
    tokenWeight: "~2,400 tokens",
    prevents: "Noisy HTML parsing errors, anti-bot blocking & outdated API specs",
    bestFor: "Competitive intelligence, web scraping, and deep doc crawling",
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
    beforeAfterDiff: {
      bad: `// Fragile raw HTML scraping with cheerio that breaks on client-rendered SPAs\nconst html = await fetch("https://competitor.com").then(r => r.text());\n// Fails: returns empty <div id="root"> without JS rendering`,
      good: `// Clean LLM-ready markdown extracted through headless crawler\nconst { markdown } = await firecrawl.scrape({\n  url: "https://competitor.com",\n  formats: ["markdown"],\n});`,
      explanation: "Firecrawl transforms complex dynamic web pages into pristine LLM markdown.",
    },
  },
  {
    id: "magic-ui",
    name: "Magic UI & 21st.dev Component MCP",
    description: "Eliminates generic AI-slop UIs by providing high-craft, animated React/Tailwind components.",
    category: "mcp",
    tags: ["ui", "magic-ui", "components", "design"],
    tokenWeight: "~2,500 tokens",
    prevents: "Generic AI-slop layouts, unstyled buttons & amateur design",
    bestFor: "High-craft marketing pages, animated hero sections & interactive cards",
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "@21st-dev/magic@latest"],
      env: {
        TWENTY_FIRST_API_KEY: "{env:TWENTY_FIRST_API_KEY}",
      },
    },
    envVars: {
      TWENTY_FIRST_API_KEY: "21st.dev / Magic API Key for component access",
    },
    envHints: {
      TWENTY_FIRST_API_KEY: "Generate API key at https://21st.dev/account/api-keys",
    },
    beforeAfterDiff: {
      bad: `// Typical amateur AI slop card\n<div className="bg-white p-4 shadow rounded">\n  <h3 className="text-xl font-bold">Feature</h3>\n  <p className="text-gray-600">Great stuff here</p>\n</div>`,
      good: `// Polished Magic UI component with subtle gradient border & blur\n<ShineBorder borderRadius={12} borderWidth={1} duration={14} color={["#A07CFE", "#FE8FB5", "#FFBE7B"]}>\n  <div className="p-6 bg-zinc-950/80 backdrop-blur-md rounded-xl">\n    <TextAnimate animation="blurInUp" as="h3" className="text-lg font-semibold tracking-tight">Feature</TextAnimate>\n  </div>\n</ShineBorder>`,
      explanation: "Magic UI gives agents battle-tested, animated modern design components instead of generic grey cards.",
    },
  },
  {
    id: "vercel",
    name: "Vercel Platform MCP",
    description: "Deployment logs, environment variable sync, and domain status checks right from agent turns.",
    category: "mcp",
    tags: ["deployment", "vercel", "cloud", "devops"],
    tokenWeight: "~2,500 tokens",
    prevents: "Failed production builds, missing env vars & broken preview URLs",
    bestFor: "Next.js zero-downtime deployment, build debugging & env audits",
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "@vercel/mcp@latest"],
      env: {
        VERCEL_TOKEN: "{env:VERCEL_TOKEN}",
      },
    },
    envVars: {
      VERCEL_TOKEN: "Vercel Personal Access Token",
    },
    envHints: {
      VERCEL_TOKEN: "Create personal token at https://vercel.com/account/tokens",
    },
    beforeAfterDiff: {
      bad: `// Developer deploys blindly; build fails on Vercel with cryptic error\n// Agent cannot see build log and makes incorrect guesses`,
      good: `// Agent inspects Vercel deployment logs and checks missing env vars directly\nconst deployment = await vercel.getDeployment({ id: "dpl_123" });\n// Identifies missing NEXT_PUBLIC_API_URL before user notices failure`,
      explanation: "Vercel MCP exposes build logs, preview deployments, and project settings directly to the agent.",
    },
  },
  {
    id: "upstash",
    name: "Upstash Redis MCP",
    description: "Serverless Redis rate limiting, KV caching, and pub/sub message brokers for high-traffic apps.",
    category: "mcp",
    tags: ["database", "redis", "upstash", "cache", "ratelimit"],
    tokenWeight: "~2,500 tokens",
    prevents: "Wallet-draining DDOS loops, API rate abuse & cache stampedes",
    bestFor: "Next.js edge middleware rate limiting and high-speed session storage",
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "@upstash/mcp-server@latest"],
      env: {
        UPSTASH_EMAIL: "{env:UPSTASH_EMAIL}",
        UPSTASH_API_KEY: "{env:UPSTASH_API_KEY}",
      },
    },
    envVars: {
      UPSTASH_EMAIL: "Upstash account email address",
      UPSTASH_API_KEY: "Upstash API management key",
    },
    envHints: {
      UPSTASH_EMAIL: "Your email used on https://console.upstash.com",
      UPSTASH_API_KEY: "Obtain management key from https://console.upstash.com/account/api",
    },
    beforeAfterDiff: {
      bad: `// Unprotected public AI endpoint vulnerable to infinite scraping & billing attack\nexport async function POST(req: Request) {\n  const { prompt } = await req.json();\n  return generateExpensiveAiResponse(prompt);\n}`,
      good: `// Edge rate-limited endpoint via Upstash sliding window\nconst ratelimit = new Ratelimit({ redis: Redis.fromEnv(), limiter: Ratelimit.slidingWindow(10, "10 s") });\nexport async function POST(req: Request) {\n  const ip = req.headers.get("x-forwarded-for") ?? "127.0.0.1";\n  const { success } = await ratelimit.limit(ip);\n  if (!success) return new Response("Too Many Requests", { status: 429 });\n  return generateExpensiveAiResponse(prompt);\n}`,
      explanation: "Upstash MCP sets up durable Redis rate limiters to protect AI APIs from bankruptcy.",
    },
  },
  {
    id: "resend",
    name: "Resend Email MCP",
    description: "Transactional emails, waitlist verification, and deliverability checks without SMTP pain.",
    category: "mcp",
    tags: ["email", "resend", "notifications", "waitlist"],
    tokenWeight: "~2,400 tokens",
    prevents: "Spam folder delivery, unhandled bounce webhooks & broken invite links",
    bestFor: "Magic link auth, waitlist confirmations, and invoice emails",
    server: {
      type: "local",
      command: "npx",
      args: ["-y", "resend-mcp@latest"],
      env: {
        RESEND_API_KEY: "{env:RESEND_API_KEY}",
      },
    },
    envVars: {
      RESEND_API_KEY: "Resend API Key (re_...)",
    },
    envHints: {
      RESEND_API_KEY: "Create API key at https://resend.com/api-keys",
    },
    beforeAfterDiff: {
      bad: `// Fragile Nodemailer setup with hardcoded Gmail password in env\nconst transporter = nodemailer.createTransport({ service: 'gmail', auth: { user: 'me', pass: 'secret' } });\n// Fails on modern cloud runtimes, gets blocked as spam`,
      good: `// Modern transactional email with React templates and verified DKIM domain\nconst { data, error } = await resend.emails.send({\n  from: "Acme <onboarding@resend.dev>",\n  to: [userEmail],\n  subject: "Welcome to VibeStack",\n  react: WelcomeEmail({ inviteUrl }),\n});`,
      explanation: "Resend MCP allows the agent to verify domain DNS records and send transactional emails reliably.",
    },
  },
];

// ---------------------------------------------------------------------------
// Skills (12 total)
// ---------------------------------------------------------------------------

export const CATALOG_SKILLS: CatalogSkillItem[] = [
  {
    id: "nextjs-app-router",
    name: "Next.js App Router Architecture",
    description: "Best practices for React Server Components, Server Actions, streaming, and metadata.",
    category: "skill",
    tags: ["nextjs", "react", "frontend", "architecture"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Client-side watermarks, accidental secrets in bundles, and slow page loads",
    bestFor: "Next.js 14/15 modern full-stack web applications",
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
    beforeAfterDiff: {
      bad: `"use client";\n// Leaking server database credentials to client bundle\nimport { db } from "@/lib/db";\nexport default function Page() {\n  const data = db.query(); // Crashes in browser & leaks DB secrets\n}`,
      good: `// Clean Server Component with collocated async fetch\nimport { db } from "@/lib/db";\nexport default async function Page() {\n  const data = await db.query();\n  return <DataDisplay items={data} />;\n}`,
      explanation: "Enforces server component boundaries so server secrets never leak into client JS bundles.",
    },
  },
  {
    id: "supabase-rls-security",
    name: "Supabase RLS & Security Policies",
    description: "Row Level Security verification, granular tenant isolation, and secure auth helpers.",
    category: "skill",
    tags: ["security", "supabase", "rls", "postgres"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Public data dumps, missing tenant isolation & IDOR leaks",
    bestFor: "Multi-tenant Supabase and Postgres applications",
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
    beforeAfterDiff: {
      bad: `-- Table created without RLS: anyone with anon key can dump all rows!\nCREATE TABLE user_notes (\n  id UUID PRIMARY KEY,\n  user_id UUID,\n  secret_content TEXT\n);`,
      good: `CREATE TABLE user_notes (\n  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n  user_id UUID REFERENCES auth.users NOT NULL,\n  secret_content TEXT\n);\nALTER TABLE user_notes ENABLE ROW LEVEL SECURITY;\nCREATE POLICY "Users can access own notes" ON user_notes\n  FOR ALL USING (auth.uid() = user_id);`,
      explanation: "Mandates explicit RLS on every table to guarantee complete tenant isolation.",
    },
  },
  {
    id: "playwright-e2e-verify",
    name: "Playwright E2E Verification",
    description: "Reliable browser test execution, isolated ephemeral fixtures, and flaky-free assertions.",
    category: "skill",
    tags: ["testing", "playwright", "e2e", "qa"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Flaky tests with arbitrary sleep delays & brittle CSS selectors",
    bestFor: "Critical signup, payment, and dashboard user journeys",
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
    beforeAfterDiff: {
      bad: `// Brittle CSS selectors and race-condition prone sleep\nawait page.click(".btn-primary-2 > span");\nawait page.waitForTimeout(3000); // Flaky!`,
      good: `// Semantic role locator with auto-waiting web assertion\nconst submitBtn = page.getByRole("button", { name: "Submit Order" });\nawait expect(submitBtn).toBeEnabled();\nawait submitBtn.click();\nawait expect(page.getByText("Order Confirmed")).toBeVisible();`,
      explanation: "Replaces flaky setTimeout sleeps with resilient web-first auto-waiting assertions.",
    },
  },
  {
    id: "strict-zod-api",
    name: "Strict Zod API Validation",
    description: "Contract-first endpoint design with runtime schema validation and zero unchecked types.",
    category: "skill",
    tags: ["typescript", "zod", "api", "validation"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Unchecked type casting with 'as', 500 runtime crashes & payload injection",
    bestFor: "Public REST endpoints, Server Actions, and webhook handlers",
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
    beforeAfterDiff: {
      bad: `// Dangerous type casting without runtime checks\nexport async function POST(req: Request) {\n  const body = (await req.json()) as { email: string; amount: number };\n  // If body.amount is negative or undefined, logic crashes or corrupts data\n}`,
      good: `const PayloadSchema = z.object({\n  email: z.string().email(),\n  amount: z.number().positive(),\n});\nexport async function POST(req: Request) {\n  const result = PayloadSchema.safeParse(await req.json());\n  if (!result.success) return Response.json({ error: result.error.issues }, { status: 400 });\n  // result.data is strictly validated at runtime\n}`,
      explanation: "Guarantees runtime schema validation so malformed payloads are safely rejected before hitting business logic.",
    },
  },
  {
    id: "frontend-design-system",
    name: "Frontend Design System & Aesthetics",
    description: "Eliminates generic AI-slop UI with cohesive spacing, typography, and contrast rules.",
    category: "skill",
    tags: ["design", "ui", "styling", "frontend"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Generic AI purple gradients, washed-out low contrast & chaotic margins",
    bestFor: "Landing pages, dashboards, and tactile mission-control interfaces",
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
    beforeAfterDiff: {
      bad: `// Templated generic AI design with random paddings and purple gradients\n<div className="bg-gradient-to-r from-purple-500 to-pink-500 p-[17px] m-[9px] rounded-lg text-gray-300">`,
      good: `// Calibrated design tokens with tactile depth and WCAG-compliant contrast\n<div className="p-6 rounded-xl bg-zinc-900/80 border border-zinc-800 text-zinc-100 shadow-xl backdrop-blur-md">`,
      explanation: "Applies coherent 4px/8px grid units and high-contrast dark tokens to eliminate generic AI UI tropes.",
    },
  },
  {
    id: "stripe-webhook-idempotency",
    name: "Stripe Webhook Idempotency & Security",
    description: "Enforces stripe.webhooks.constructEvent signature verification and idempotent DB writes.",
    category: "skill",
    tags: ["stripe", "billing", "security", "webhooks"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Double-charging customer cards, forged webhooks & duplicate order fulfillment",
    bestFor: "Stripe invoice, checkout.session.completed & subscription webhooks",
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
    beforeAfterDiff: {
      bad: `// Vulnerable webhook handler: parsed JSON and no duplicate check\nexport async function POST(req: Request) {\n  const event = await req.json(); // Forged event without signature check!\n  await grantCredits(event.data.object.customer, 500); // Triggered multiple times on Stripe retry!\n}`,
      good: `const buf = await req.text();\nconst sig = req.headers.get("stripe-signature")!;\nconst event = stripe.webhooks.constructEvent(buf, sig, process.env.STRIPE_WEBHOOK_SECRET!);\n// Check idempotency ledger before fulfillment\nconst inserted = await db.insertIdempotentEvent(event.id);\nif (!inserted) return Response.json({ received: true });\nawait grantCredits(event.data.object.customer, 500);`,
      explanation: "Verifies HMAC signatures and records event IDs in a unique ledger to prevent duplicate processing.",
    },
  },
  {
    id: "auth-rbac-guard",
    name: "Server-Side Auth & RBAC Guard",
    description: "Enforces server-side session checks on every route/action to prevent IDOR bugs.",
    category: "skill",
    tags: ["auth", "security", "rbac", "backend"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "IDOR data leaks, privilege escalation & client-spoofed roles",
    bestFor: "Role-based access control and multi-tenant admin dashboards",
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
    beforeAfterDiff: {
      bad: `// Client passes userId directly in body: catastrophic IDOR vulnerability!\nexport async function deleteDocument(docId: string, userId: string) {\n  await db.documents.delete({ where: { id: docId, userId } }); // Attacker supplies someone else's ID\n}`,
      good: `export async function deleteDocument(docId: string) {\n  const session = await auth.getServerSession();\n  if (!session?.user) throw new Error("Unauthorized");\n  // Derive user identity strictly from server session\n  await db.documents.delete({ where: { id: docId, userId: session.user.id } });\n}`,
      explanation: "Ensures user and organization IDs are derived exclusively from verified server session tokens.",
    },
  },
  {
    id: "structured-observability",
    name: "Structured Observability & Error Boundaries",
    description: "Adds /api/health endpoint, structured JSON logging, and scrubbed error boundaries.",
    category: "skill",
    tags: ["observability", "sentry", "monitoring", "logging"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "White-screen React crashes, unmonitored outages & leaked customer PII in logs",
    bestFor: "Production diagnostics, health monitors & uptime alerting",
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
    beforeAfterDiff: {
      bad: `// Unstructured console.log leaking API keys and auth headers\nconsole.log("Failed request:", req.headers, err);`,
      good: `// Structured JSON log with automated PII & secret redactor\nlogger.error({\n  event: "checkout_failed",\n  error: err.message,\n  userId: hashIdentifier(user.id),\n  timestamp: new Date().toISOString(),\n});`,
      explanation: "Eliminates chaotic console logs with standardized JSON telemetry and automatic PII sanitization.",
    },
  },
  {
    id: "persistent-plan-and-memory",
    name: "Persistent Plan & Memory Architecture",
    description: "Forces the agent to maintain tasks/todo.md and ARCHITECTURE.md across long sessions.",
    category: "skill",
    tags: ["workflow", "memory", "planning", "productivity"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Context amnesia, forgotten subtasks & repetitive circular work across agent turns",
    bestFor: "Long-running multi-day projects and complex multi-file refactors",
    skill: {
      slug: "persistent-plan-and-memory",
      content: `---
name: persistent-plan-and-memory
description: Enforce persistent file-based task tracking and architectural memory across long coding sessions
---

# Persistent Plan & Memory Protocol

## Protocol
1. **Maintain \`tasks/todo.md\`**: Create and keep an up-to-date checklist of pending, in-progress, and completed tasks at the repository root.
2. **Maintain \`ARCHITECTURE.md\`**: Document key architectural choices, data models, and module boundaries in a persistent markdown document.
3. **Check Status Before Acting**: Read \`tasks/todo.md\` at the beginning of each turn to prevent duplicate work or context amnesia.
4. **Mark Complete Incrementally**: Mark items checked (\`[x]\`) immediately upon verification, never before.
`,
    },
    beforeAfterDiff: {
      bad: `// Agent runs in circles across multi-turn sessions, re-reading the same files\n// and forgetting which components were already refactored.`,
      good: `// Agent creates tasks/todo.md & ARCHITECTURE.md\n// Updates checkboxes as each module passes verification:\n// - [x] 1. Auth middleware (verified)\n// - [/] 2. Stripe checkout handler (in progress)`,
      explanation: "Keeps a persistent file ledger on disk so the agent never loses its place between long turns.",
    },
  },
  {
    id: "tdd-and-red-team-loop",
    name: "TDD & Red Team Verification Loop",
    description: "Writes failing tests first, verifies in Playwright, and runs a security self-critique.",
    category: "skill",
    tags: ["tdd", "testing", "security", "redteam", "qa"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "False-positive passing tests, untested edge cases & unverified assumptions",
    bestFor: "Mission-critical financial, authentication, and core domain logic",
    skill: {
      slug: "tdd-and-red-team-loop",
      content: `---
name: tdd-and-red-team-loop
description: Rigorous Test-Driven Development and security red-team adversarial evaluation loop
---

# TDD & Red Team Verification Loop

## The 3-Phase Loop
1. **Phase 1: Write Failing Test (Red)**: Write an explicit unit or integration test exposing the desired behavior or edge condition. Run it to confirm it fails for the expected reason.
2. **Phase 2: Minimal Implementation (Green)**: Write the minimal clean code to make the test pass. Run the test suite to verify.
3. **Phase 3: Adversarial Red Team (Critique)**: Formulate at least 2 attack vectors (e.g. malformed inputs, race conditions, expired tokens) and test boundary defenses before declaring complete.
`,
    },
    beforeAfterDiff: {
      bad: `// Developer writes implementation and test simultaneously without verifying failure\n// Test accidentally asserts on trivial condition and never caught the underlying bug`,
      good: `// 1. Write failing test reproducing bug (Red)\n// 2. Implement fix (Green)\n// 3. Red-team attack test: inject SQL strings, null bytes, and concurrent requests`,
      explanation: "Enforces red-green-refactor with an adversarial critique stage before any code is stamped ready.",
    },
  },
  {
    id: "zero-downtime-deploy-checklist",
    name: "Zero-Downtime Deploy Checklist",
    description: "Audits env vars, migrations, and build output before production deploy.",
    category: "skill",
    tags: ["deploy", "devops", "checklist", "production"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Broken production deployments, schema-code mismatches & missing environment variables",
    bestFor: "Next.js, Vercel, Docker, and Supabase production releases",
    skill: {
      slug: "zero-downtime-deploy-checklist",
      content: `---
name: zero-downtime-deploy-checklist
description: Pre-flight checklist to ensure schema migrations and environment variables are safe for release
---

# Zero-Downtime Deploy Checklist

## Pre-Flight Gates
1. **Backwards-Compatible Schema**: Ensure database changes are non-breaking (expand and contract pattern). Add columns as nullable before requiring them in code.
2. **Environment Variable Audit**: Run \`vibe doctor\` to confirm every \`{env:VAR}\` key is documented and configured in the production environment.
3. **Dry-Run Production Build**: Execute \`npm run build\` and verify zero typecheck errors, lint errors, or unhandled promise rejections.
4. **Canary / Preview Verification**: Deploy to a preview branch and verify \`/api/health\` responds HTTP 200 before cutting over production traffic.
`,
    },
    beforeAfterDiff: {
      bad: `// Dropping a database column immediately while old container versions are still running\nALTER TABLE users DROP COLUMN username; // Causes 500 errors on active traffic`,
      good: `// Phase 1: Add new column as nullable\n// Phase 2: Deploy code writing to both old and new columns\n// Phase 3: Backfill data\n// Phase 4: Drop old column safely`,
      explanation: "Guides database and API changes through non-breaking expand-and-contract deployment phases.",
    },
  },
  {
    id: "rate-limit-and-bot-protection",
    name: "Rate Limiting & Bot Protection",
    description: "Protects public API routes and AI endpoints from wallet-draining abuse.",
    category: "skill",
    tags: ["security", "ratelimit", "bot", "abuse", "api"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Runaway LLM API costs, credential stuffing attacks & scraped content leaks",
    bestFor: "Public generative AI APIs, authentication endpoints, and contact forms",
    skill: {
      slug: "rate-limit-and-bot-protection",
      content: `---
name: rate-limit-and-bot-protection
description: Defense against bot scraping, API abuse, and runaway LLM billing loops
---

# Rate Limiting & Bot Protection

## Defense Gates
1. **IP & User Sliding Windows**: Enforce tier-specific rate limits on every unauthenticated or public endpoint using Upstash Redis or in-memory token buckets.
2. **Cost-Aware AI Budgeting**: Cap per-user daily token allocations on all LLM proxy routes. Return 429 when budget is exhausted.
3. **Bot Detection Headers**: Inspect User-Agent, referer, and IP reputation. Block known scrapers and automation tools on high-value endpoints.
4. **Honeypot Fields on Forms**: Include invisible honeypot form fields to trap naive submission bots without impacting accessibility.
`,
    },
    beforeAfterDiff: {
      bad: `// Naked OpenAI endpoint reachable without authentication or rate limits\nexport async function POST(req: Request) {\n  const res = await openai.chat.completions.create({ ... }); // $5,000 bill overnight\n}`,
      good: `export async function POST(req: Request) {\n  const session = await verifySession();\n  const { success } = await ratelimit.limit(\`ai_\${session.userId}\`);\n  if (!success) return new Response("Daily quota exceeded", { status: 429 });\n  const res = await openai.chat.completions.create({ ... });\n}`,
      explanation: "Applies sliding-window limits and daily spending caps to prevent wallet-draining API abuse.",
    },
  },
];

// ---------------------------------------------------------------------------
// Rules (6 total)
// ---------------------------------------------------------------------------

export const CATALOG_RULES: CatalogRuleItem[] = [
  {
    id: "typescript-strict",
    name: "TypeScript Strict Mode",
    description: "Enforce strict null checks, no unchecked indexed access, and zero `any` usage.",
    category: "rule",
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
      bad: `const user: any = JSON.parse(raw);\nconsole.log(user.profile.name); // Crashes if profile is undefined`,
      good: `const user = UserSchema.parse(JSON.parse(raw));\nconsole.log(user.profile?.name ?? "Anonymous");`,
      explanation: "Bans 'any' and non-null assertions to eliminate undefined runtime crashes.",
    },
  },
  {
    id: "no-secret-leaks",
    name: "Zero Secret Leaks",
    description: "Prevent hardcoded API keys, tokens, and credentials from ever reaching source files.",
    category: "rule",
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
      bad: `// Inconsistent error formats and leaked stack traces\nres.status(500).send("Error: " + err.stack);`,
      good: `return Response.json({\n  error: {\n    code: "UNAUTHORIZED",\n    message: "Invalid session token",\n  }\n}, { status: 401 });`,
      explanation: "Ensures uniform error structures and prevents internal stack trace leaks.",
    },
  },
  {
    id: "no-idors-or-unvalidated-inputs",
    name: "Prevent IDORs & Unvalidated Inputs",
    description: "Mandates server-side authorization checks and Zod schema validation for all parameters.",
    category: "rule",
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
      bad: `// Updating record directly by ID without verifying owner\nawait db.project.update({ where: { id: req.params.id }, data: req.body });`,
      good: `const session = await auth();\nawait db.project.update({\n  where: { id: req.params.id, organizationId: session.orgId },\n  data: validatedData,\n});`,
      explanation: "Guarantees resource queries are scoped by tenant/organization ownership.",
    },
  },
  {
    id: "no-mock-data-in-prod",
    name: "No Mock Data in Production",
    description: "Forbids hardcoded placeholder arrays, fake users, or test fixtures in production code paths.",
    category: "rule",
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
      bad: `// Hardcoded fallback data in production UI\nconst users = data?.users ?? [\n  { id: "1", name: "John Doe", email: "john@example.com" },\n  { id: "2", name: "Jane Smith", email: "jane@example.com" },\n];`,
      good: `const users = data?.users ?? [];\nif (users.length === 0) {\n  return <EmptyState title="No users found" description="Invite team members to get started." />;\n}`,
      explanation: "Prohibits dummy mock data arrays in production components in favor of authentic empty states.",
    },
  },
  {
    id: "plan-before-editing",
    name: "Plan Architecture Before Editing",
    description: "Requires writing out files to be touched, edge cases, and test strategy before modifying code.",
    category: "rule",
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
      bad: `// Agent immediately starts editing random files across packages without a plan,\n// introducing mismatched types and leaving broken partial implementations.`,
      good: `// Agent formulates 3-step structured architectural plan:\n// 1. Update schema contracts in packages/schema\n// 2. Implement logic and type-check packages/cli\n// 3. Verify in test suite with temp directories`,
      explanation: "Forces structured multi-phase planning before modifying any source code.",
    },
  },
];

// ---------------------------------------------------------------------------
// Starter Presets (6 total) + Kickstarter Prompts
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
    rules: ["typescript-strict", "no-secret-leaks", "no-idors-or-unvalidated-inputs", "plan-before-editing"],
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
  {
    id: "mobile-expo-backend",
    name: "Mobile / Expo App Backend",
    description: "Production mobile backend with Supabase auth/storage, Upstash Redis rate limiting, and strict API validation.",
    slug: "mobile-expo-backend",
    version: "1.0.0",
    mcps: ["supabase", "upstash", "sentry"],
    skills: ["strict-zod-api", "rate-limit-and-bot-protection", "structured-observability"],
    rules: ["typescript-strict", "no-secret-leaks", "no-idors-or-unvalidated-inputs", "no-mock-data-in-prod"],
    prompts: [
      {
        title: "Mobile API Endpoints & Auth Architecture Plan",
        stage: "plan",
        prompt: "Map Expo mobile client auth token refresh cycles, push notification data schemas, and define rate limit quotas per device ID before writing endpoints.",
      },
      {
        title: "Implement Edge Handlers & Upstash Redis Limiting",
        stage: "build",
        prompt: "Build lightweight Edge API routes with strict Zod parsing, Upstash Redis sliding window rate limits, and Supabase RLS security.",
      },
      {
        title: "Mobile Latency, Push Token & Security Audit",
        stage: "audit",
        prompt: "Simulate mobile network throttling, audit push token storage encryption, and verify all endpoints return standardized error envelopes.",
      },
    ],
    envHints: {
      SUPABASE_ACCESS_TOKEN: "Get token at https://supabase.com/dashboard/account/tokens",
      UPSTASH_EMAIL: "Your email used on https://console.upstash.com",
      UPSTASH_API_KEY: "Obtain management key from https://console.upstash.com/account/api",
      SENTRY_AUTH_TOKEN: "Create auth token at https://sentry.io/settings/account/api/auth-tokens/",
    },
  },
  {
    id: "viral-waitlist-marketing",
    name: "Viral Waitlist & Marketing Site",
    description: "High-craft marketing launchpad with Magic UI components, Resend transactional emails, and Vercel analytics.",
    slug: "viral-waitlist-marketing",
    version: "1.0.0",
    mcps: ["magic-ui", "resend", "vercel"],
    skills: ["frontend-design-system", "rate-limit-and-bot-protection", "zero-downtime-deploy-checklist"],
    rules: ["typescript-strict", "no-secret-leaks", "plan-before-editing", "no-mock-data-in-prod"],
    prompts: [
      {
        title: "Waitlist Viral Referral & Email Strategy Plan",
        stage: "plan",
        prompt: "Design viral referral mechanisms (position bump per referral), double opt-in email flows, and craft a tactile obsidian marketing layout.",
      },
      {
        title: "Scaffold Magic UI Landing & Resend Integration",
        stage: "build",
        prompt: "Construct responsive hero section with Magic UI components, integrate Resend email delivery with DKIM verification, and add bot honeypot protection.",
      },
      {
        title: "Deliverability, Bot Abuse & Lighthouse Audit",
        stage: "audit",
        prompt: "Test email deliverability with spam checkers, simulate bot referral spam to verify rate limiters, and audit mobile Lighthouse performance.",
      },
    ],
    envHints: {
      TWENTY_FIRST_API_KEY: "Generate API key at https://21st.dev/account/api-keys",
      RESEND_API_KEY: "Create API key at https://resend.com/api-keys",
      VERCEL_TOKEN: "Create personal token at https://vercel.com/account/tokens",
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
