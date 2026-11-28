import type { CatalogSkillItem } from "./types";

export const CATALOG_SKILLS: CatalogSkillItem[] = [
  // --- React / Next.js / UI (9) ---
  {
    id: "nextjs-app-router",
    name: "Next.js App Router Architecture",
    description: "Best practices for React Server Components, Server Actions, streaming, and metadata.",
    category: "skill",
    domainCategory: "Frontend & UI",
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
1. Server Components by default; only use "use client" for interactivity.
2. Colocate async data fetching in Server Components.
3. Validate Server Action inputs with Zod.
4. Provide loading.tsx and error.tsx for route segments.
`,
    },
    beforeAfterDiff: {
      bad: `"use client";\nimport { db } from "@/lib/db";\nexport default function Page() { return db.query(); } // Leaks DB credentials to client bundle`,
      good: `import { db } from "@/lib/db";\nexport default async function Page() { const data = await db.query(); return <View items={data} />; }`,
      explanation: "Keeps database access on the server so credentials never reach client JavaScript.",
    },
  },
  {
    id: "vercel-react-best-practices",
    name: "Vercel React Performance Best Practices",
    description: "Eliminates unnecessary re-renders, optimizes bundle splitting, and avoids client waterfall requests.",
    category: "skill",
    domainCategory: "Frontend & UI",
    tags: ["react", "performance", "optimization", "vercel"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Cascading network waterfalls, sluggish re-renders & bloated client bundles",
    bestFor: "High-traffic web apps and responsive dashboard interfaces",
    skill: {
      slug: "vercel-react-best-practices",
      content: `---
name: vercel-react-best-practices
description: Optimization protocols for React rendering, suspense streaming, and minimal bundle sizes
---

# Vercel React Performance Best Practices

## Protocols
1. Defer non-critical components with next/dynamic or React.lazy.
2. Eliminate sequential client-side fetch waterfalls; use Promise.all or colocate on server.
3. Memoize expensive computation with useMemo and callbacks with useCallback.
4. Use standard image optimization via next/image with explicit aspect ratios.
`,
    },
    beforeAfterDiff: {
      bad: `useEffect(() => { fetchA().then(() => fetchB()); }, []); // Cascading waterfall`,
      good: `// Parallelized server execution before rendering\nconst [a, b] = await Promise.all([fetchA(), fetchB()]);`,
      explanation: "Resolves dependencies in parallel on the server to eradicate client waterfalls.",
    },
  },
  {
    id: "shadcn-tailwind-architect",
    name: "shadcn/ui & Tailwind v4 Architecture",
    description: "Scalable component composition using Radix primitives, class-variance-authority, and clean tokens.",
    category: "skill",
    domainCategory: "Frontend & UI",
    tags: ["shadcn", "tailwind", "radix", "ui"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Inconsistent UI components, unstyled focus states & brittle CSS class overrides",
    bestFor: "Accessible design systems and enterprise SaaS web applications",
    skill: {
      slug: "shadcn-tailwind-architect",
      content: `---
name: shadcn-tailwind-architect
description: Architectural patterns for shadcn/ui components, CVA variants, and Tailwind design tokens
---

# shadcn/ui & Tailwind Architecture

## Principles
1. Base components on headless Radix UI primitives for keyboard and screen reader accessibility.
2. Structure component variations using class-variance-authority (cva).
3. Combine conditional classes exclusively with cn() (clsx + tailwind-merge).
4. Do not hardcode hex colors; reference semantic theme tokens.
`,
    },
    beforeAfterDiff: {
      bad: `<button className={"btn " + (primary ? "bg-blue-500" : "bg-gray-200") + " " + props.className}>`,
      good: `const buttonVariants = cva("inline-flex items-center justify-center rounded-md font-medium", { ... });\nexport function Button({ variant, className, ...props }) { return <button className={cn(buttonVariants({ variant }), className)} {...props} />; }`,
      explanation: "Uses cva and tailwind-merge to safely resolve class conflicts and support clean variants.",
    },
  },
  {
    id: "frontend-design-system",
    name: "Frontend Design System & Aesthetics",
    description: "Eliminates generic AI-slop UI with cohesive spacing, typography, and contrast rules.",
    category: "skill",
    domainCategory: "Frontend & UI",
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
1. Calibrated typography scale with explicit line heights and tracking.
2. High-contrast foregrounds (WCAG 4.5:1+) anchored to deep neutrals.
3. Cohesive 4px/8px spatial rhythm across all padding and margins.
4. Purposeful micro-interactions with visible focus rings.
`,
    },
    beforeAfterDiff: {
      bad: `<div className="bg-gradient-to-r from-purple-500 to-pink-500 p-[17px] m-[9px]">`,
      good: `<div className="p-6 rounded-xl bg-zinc-900/80 border border-white/10 text-zinc-100 shadow-xl backdrop-blur-md">`,
      explanation: "Applies coherent 4px/8px grid units and high-contrast dark tokens to eliminate generic AI UI tropes.",
    },
  },
  {
    id: "bento-editorial-layout",
    name: "Bento Grid & Editorial Layout System",
    description: "Asymmetric bento grid compositions, visual hierarchy, and balanced hero sections.",
    category: "skill",
    domainCategory: "Frontend & UI",
    tags: ["layout", "bento", "grid", "editorial"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Boring repetitive 3-card columns and lack of visual focal points",
    bestFor: "Feature tour sections, landing pages, and portfolio showcases",
    skill: {
      slug: "bento-editorial-layout",
      content: `---
name: bento-editorial-layout
description: Principles for composing asymmetric high-conversion bento grids and editorial layouts
---

# Bento Grid & Editorial Layout System

## Rules
1. Anchor layouts with one prominent 2x2 hero card surrounded by 1x1 detail cards.
2. Use subtle interior border gradients and ambient background glows.
3. Ensure fluid responsiveness down to single-column mobile viewports.
`,
    },
    beforeAfterDiff: {
      bad: `// Repetitive identical 3-column cards with zero visual hierarchy`,
      good: `// Dynamic asymmetric bento grid with 2-span hero visual and interactive widgets`,
      explanation: "Creates engaging asymmetric card layouts that direct user focus effectively.",
    },
  },
  {
    id: "framer-motion-choreography",
    name: "Framer Motion Choreography",
    description: "Smooth layout transitions, spring physics, orchestrated stagger animations, and gestures.",
    category: "skill",
    domainCategory: "Frontend & UI",
    tags: ["animation", "motion", "framer-motion", "microinteractions"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Janky layout pops, jarring page transitions & motion sickness triggers",
    bestFor: "Interactive modals, collapsible accordions, and list reordering",
    skill: {
      slug: "framer-motion-choreography",
      content: `---
name: framer-motion-choreography
description: Choreographed micro-interactions using Framer Motion with respectful prefers-reduced-motion
---

# Framer Motion Choreography

## Guidelines
1. Respect prefers-reduced-motion media query on all motion elements.
2. Prefer spring physics (stiffness: 300, damping: 25) over linear transitions.
3. Animate layout changes using layout and AnimatePresence with unique keys.
`,
    },
    beforeAfterDiff: {
      bad: `// Jarring instant DOM unmounting without transition`,
      good: `// Seamless exit transition with layout animation and reduced-motion fallback`,
      explanation: "Provides smooth layout transitions while honoring accessibility preferences.",
    },
  },
  {
    id: "wcag-accessibility-audit",
    name: "WCAG 2.2 AA Accessibility Audit",
    description: "Keyboard traps, ARIA attributes, color contrast, and screen reader announcements.",
    category: "skill",
    domainCategory: "Frontend & UI",
    tags: ["a11y", "wcag", "accessibility", "aria"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Inaccessible forms, missing image alt attributes & keyboard navigation traps",
    bestFor: "Passing accessibility compliance gates and supporting assistive technology",
    skill: {
      slug: "wcag-accessibility-audit",
      content: `---
name: wcag-accessibility-audit
description: Comprehensive verification protocol for WCAG 2.2 AA accessibility standards
---

# WCAG 2.2 AA Accessibility Audit

## Checklist
1. All interactive elements must be focusable via Tab with visible outline rings.
2. Custom controls must supply appropriate role and aria-* attributes.
3. Color contrast must exceed 4.5:1 for normal text and 3:1 for large text.
4. Dynamic notifications must be announced via aria-live regions.
`,
    },
    beforeAfterDiff: {
      bad: `<div onClick={submit}>Submit</div> // Unreachable via keyboard, invisible to screen readers`,
      good: `<button type="button" onClick={submit} className="focus-visible:ring-2 focus-visible:ring-emerald-400">Submit</button>`,
      explanation: "Replaces un-focusable divs with semantic buttons and visible focus indicators.",
    },
  },
  {
    id: "responsive-mobile-first",
    name: "Mobile-First Responsive Layouts",
    description: "Fluid fluid typography, touch target padding, and robust viewport breakpoints.",
    category: "skill",
    domainCategory: "Frontend & UI",
    tags: ["responsive", "mobile", "css", "layout"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Horizontal overflow scrolling, unclickable tiny touch targets (<44px) & broken mobile menus",
    bestFor: "Cross-device web design across smartphone, tablet, and desktop screens",
    skill: {
      slug: "responsive-mobile-first",
      content: `---
name: responsive-mobile-first
description: Mobile-first responsive layout strategies with fluid typography and touch targets
---

# Mobile-First Responsive Layouts

## Rules
1. Write base styles for mobile viewports; layer desktop modifications with min-width media queries (sm:, md:, lg:).
2. All tap targets must be at least 44x44 CSS pixels.
3. Prevent horizontal scrolling with overflow-x-hidden on outer containers.
`,
    },
    beforeAfterDiff: {
      bad: `<button className="p-1 text-[10px]">Tiny unclickable button on phone</button>`,
      good: `<button className="min-h-[44px] min-w-[44px] px-4 py-2.5 text-xs sm:text-sm">Accessible tap target</button>`,
      explanation: "Enforces 44px minimum touch targets so mobile users can easily interact with controls.",
    },
  },
  {
    id: "seo-opengraph-metadata",
    name: "Dynamic SEO & OpenGraph Engine",
    description: "Generate dynamic social preview images, JSON-LD structured data, and canonical meta tags.",
    category: "skill",
    domainCategory: "Frontend & UI",
    tags: ["seo", "opengraph", "metadata", "json-ld"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Missing preview images when shared on Twitter/iMessage & duplicate content indexing",
    bestFor: "Marketing pages, blog posts, and public SaaS link previews",
    skill: {
      slug: "seo-opengraph-metadata",
      content: `---
name: seo-opengraph-metadata
description: Dynamic OpenGraph image generation and complete SEO metadata protocols in Next.js
---

# Dynamic SEO & OpenGraph Engine

## Protocols
1. Export generateMetadata() function dynamically from page segments.
2. Generate automatic branded social cards via ImageResponse (@vercel/og).
3. Include JSON-LD Schema.org structured data for organization and product entities.
`,
    },
    beforeAfterDiff: {
      bad: `// Static title without OpenGraph image or description`,
      good: `export async function generateMetadata({ params }): Promise<Metadata> { return { title: "...", openGraph: { images: ["/api/og?..."] } }; }`,
      explanation: "Generates rich dynamic social preview cards and structured metadata for search engines.",
    },
  },

  // --- Backend & Data (7) ---
  {
    id: "strict-zod-api",
    name: "Strict Zod API Validation",
    description: "Contract-first endpoint design with runtime schema validation and zero unchecked types.",
    category: "skill",
    domainCategory: "Databases & Storage",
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
1. Define request and response contracts as Zod schemas. Infer static types.
2. Never cast untrusted payloads with 'as'. Use safeParse().
3. Return structured error arrays with issues on 400 Bad Request.
`,
    },
    beforeAfterDiff: {
      bad: `const body = (await req.json()) as { amount: number }; // Crashes if amount is NaN`,
      good: `const result = Schema.safeParse(await req.json());\nif (!result.success) return Response.json(result.error, { status: 400 });`,
      explanation: "Guarantees runtime schema validation before domain logic executes.",
    },
  },
  {
    id: "supabase-rls-security",
    name: "Supabase RLS & Security Policies",
    description: "Row Level Security verification, granular tenant isolation, and secure auth helpers.",
    category: "skill",
    domainCategory: "Databases & Storage",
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
1. Enable RLS on every public schema table.
2. Write distinct policies for SELECT, INSERT, UPDATE, DELETE.
3. Anchor tenant isolation to auth.uid().
`,
    },
    beforeAfterDiff: {
      bad: `CREATE TABLE notes (id UUID, content TEXT); -- No RLS, anyone can dump all rows!`,
      good: `ALTER TABLE notes ENABLE ROW LEVEL SECURITY;\nCREATE POLICY "Users access own" ON notes FOR ALL USING (auth.uid() = user_id);`,
      explanation: "Mandates explicit RLS on every table to guarantee complete tenant isolation.",
    },
  },
  {
    id: "drizzle-orm-migrations",
    name: "Drizzle ORM & Safe Migration Protocols",
    description: "Type-safe SQL schemas, non-destructive migrations, and query performance tuning.",
    category: "skill",
    domainCategory: "Databases & Storage",
    tags: ["drizzle", "sql", "orm", "migrations"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Accidental table drops, out-of-sync schema snapshots & locking table migrations",
    bestFor: "Modern TypeScript backend applications with PostgreSQL or SQLite",
    skill: {
      slug: "drizzle-orm-migrations",
      content: `---
name: drizzle-orm-migrations
description: Non-breaking database migrations and relational query patterns with Drizzle ORM
---

# Drizzle ORM Safe Migration Protocol

## Steps
1. Generate migration files with drizzle-kit generate; inspect generated SQL before applying.
2. Never rename or drop production columns in a single migration (expand-and-contract).
3. Colocate relation schemas and export inferred Select and Insert types.
`,
    },
    beforeAfterDiff: {
      bad: `// Dropping column immediately causes downtime on running containers`,
      good: `// Phase 1: Add new column as nullable; backfill; drop old column in subsequent release`,
      explanation: "Applies expand-and-contract patterns to ensure zero downtime during database migrations.",
    },
  },
  {
    id: "prisma-schema-hygiene",
    name: "Prisma Schema Hygiene & Indexing",
    description: "Relation naming conventions, explicit index declarations, and n+1 query mitigation.",
    category: "skill",
    domainCategory: "Databases & Storage",
    tags: ["prisma", "indexing", "performance", "database"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Missing foreign key indexes and devastating N+1 query loops in nested includes",
    bestFor: "Prisma ORM backends with relational databases",
    skill: {
      slug: "prisma-schema-hygiene",
      content: `---
name: prisma-schema-hygiene
description: Schema hygiene, compound index declarations, and query optimization for Prisma
---

# Prisma Schema Hygiene

## Rules
1. Add @@index([foreignKey]) on every relation field to avoid full table scans.
2. Avoid deep nested includes in loops; use DataLoader or select specific scalar fields.
3. Use prisma.$transaction for multi-record operations requiring atomicity.
`,
    },
    beforeAfterDiff: {
      bad: `posts.map(async p => await prisma.user.findUnique({ where: { id: p.authorId } })) // N+1 query loop!`,
      good: `const users = await prisma.user.findMany({ where: { id: { in: authorIds } } }); // 1 batch query`,
      explanation: "Batches database queries to eliminate N+1 performance bottlenecks.",
    },
  },
  {
    id: "trpc-type-safe-routers",
    name: "tRPC End-to-End Type Safety",
    description: "Router composition, context middleware authorization, and React Query caching.",
    category: "skill",
    domainCategory: "Databases & Storage",
    tags: ["trpc", "typesafe", "api", "react-query"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Stale API client types, out-of-sync endpoints & unauthorized procedure execution",
    bestFor: "Full-stack monorepos sharing TypeScript types between frontend and backend",
    skill: {
      slug: "trpc-type-safe-routers",
      content: `---
name: trpc-type-safe-routers
description: End-to-end type safety with tRPC routers, protected procedures, and input validation
---

# tRPC Type-Safe Routers

## Architecture
1. Define protectedProcedure middleware that verifies authenticated session in context.
2. Validate all inputs with Zod before running procedure query or mutation.
3. Infer AppRouter types in client packages without generating static client SDKs.
`,
    },
    beforeAfterDiff: {
      bad: `// Custom fetch with manually copied interface that silently diverges when backend changes`,
      good: `// Fully inferred client RPC with autocompletion and compile-time type errors on breaking changes`,
      explanation: "Provides direct TypeScript inference from backend router to frontend hook.",
    },
  },
  {
    id: "webhook-queue-idempotency",
    name: "Webhook Queue & Idempotent Worker",
    description: "Reliable webhook ingestion, dead-letter queues, signature verification, and retries.",
    category: "skill",
    domainCategory: "Databases & Storage",
    tags: ["webhooks", "queue", "idempotency", "workers"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Lost webhook events, timeout drops & unhandled duplicate fulfillment",
    bestFor: "Asynchronous webhook consumers for Stripe, GitHub, Shopify, and Svix",
    skill: {
      slug: "webhook-queue-idempotency",
      content: `---
name: webhook-queue-idempotency
description: Reliable webhook ingestion architecture featuring signature verification and message queues
---

# Webhook Queue & Idempotent Worker

## Protocols
1. Verify raw payload signature buffer immediately upon ingress.
2. Record event ID in idempotency ledger table; return 200 OK within 1.5 seconds.
3. Offload intensive processing to background queue with exponential backoff retries.
`,
    },
    beforeAfterDiff: {
      bad: `// Heavy processing inside HTTP handler causes 30s timeout and duplicate webhook retries`,
      good: `// Fast 200 acknowledgment with event pushed to durable background queue`,
      explanation: "Prevents webhook timeout loops by decoupling acknowledgment from background execution.",
    },
  },
  {
    id: "redis-caching-invalidation",
    name: "Redis Caching & Tag-Based Invalidation",
    description: "Stale-while-revalidate caching patterns, cache key hashing, and selective cache busting.",
    category: "skill",
    domainCategory: "Databases & Storage",
    tags: ["redis", "cache", "performance", "invalidation"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Serving stale data indefinitely and cache stampedes under heavy load",
    bestFor: "E-commerce product catalogs, leaderboards, and high-read database queries",
    skill: {
      slug: "redis-caching-invalidation",
      content: `---
name: redis-caching-invalidation
description: Cache key conventions, TTL policies, and selective invalidation using Upstash Redis
---

# Redis Caching & Invalidation Protocol

## Principles
1. Namespace cache keys hierarchically: app:entity:id.
2. Always attach a sensible TTL (Time To Live) to every cached key.
3. Invalidate related cache tags immediately upon mutating operations.
`,
    },
    beforeAfterDiff: {
      bad: `// Indefinite cache with no expiration; user updates profile but sees old name forever`,
      good: `// Stale-while-revalidate with explicit cache busting on update mutation`,
      explanation: "Ensures cache tags are purged immediately when underlying database records mutate.",
    },
  },

  // --- Security & Auth (6) ---
  {
    id: "auth-rbac-guard",
    name: "Server-Side Auth & RBAC Guard",
    description: "Enforces server-side session checks on every route/action to prevent IDOR bugs.",
    category: "skill",
    domainCategory: "Auth & Security",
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

## Defense Guardrails
1. Never trust client-provided userId or role parameters.
2. Deriving identity from verified server-side session token.
3. Scope database queries strictly by authenticated tenant ID.
`,
    },
    beforeAfterDiff: {
      bad: `// Client passes userId in body: catastrophic IDOR vulnerability!\nexport async function deleteDoc(id: string, userId: string) { ... }`,
      good: `export async function deleteDoc(id: string) {\n  const session = await auth();\n  await db.delete({ where: { id, userId: session.userId } });\n}`,
      explanation: "Ensures user and organization IDs are derived exclusively from verified server session tokens.",
    },
  },
  {
    id: "better-auth-setup",
    name: "Better-Auth Modern Authentication",
    description: "Two-factor authentication, passkeys/WebAuthn, magic links, and session management.",
    category: "skill",
    domainCategory: "Auth & Security",
    tags: ["auth", "better-auth", "passkeys", "2fa"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Insecure JWT storage in localStorage and vulnerable session fixation attacks",
    bestFor: "Modern Next.js and Node.js authentication without third-party vendor lock-in",
    skill: {
      slug: "better-auth-setup",
      content: `---
name: better-auth-setup
description: Complete implementation guide for Better-Auth with Passkeys, 2FA, and secure HTTP-only cookies
---

# Better-Auth Architecture

## Standards
1. Use HTTP-only, Secure, SameSite=Lax session cookies.
2. Hash passwords with Argon2id using salt rounds calibrated for modern hardware.
3. Provide WebAuthn passkey registration alongside standard credential flows.
`,
    },
    beforeAfterDiff: {
      bad: `// Storing raw JWT tokens in browser localStorage vulnerable to XSS theft`,
      good: `// HTTP-only partitioned session cookies with cryptographic signing`,
      explanation: "Protects sessions from JavaScript XSS attacks using secure HTTP-only cookies.",
    },
  },
  {
    id: "clerk-middleware-protection",
    name: "Clerk Middleware & Organization RBAC",
    description: "Route matchers, organization switching, multi-tenant RBAC, and webhook user sync.",
    category: "skill",
    domainCategory: "Auth & Security",
    tags: ["clerk", "auth", "middleware", "organizations"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Unprotected Next.js route segments and stale user profiles in local databases",
    bestFor: "Enterprise B2B SaaS with multi-seat organization hierarchies",
    skill: {
      slug: "clerk-middleware-protection",
      content: `---
name: clerk-middleware-protection
description: Edge middleware protection and organization membership verification with Clerk
---

# Clerk Middleware Protection

## Guidelines
1. Define explicit publicRoute matchers in clerkMiddleware().
2. Enforce org permissions with auth().protect({ role: "org:admin" }).
3. Sync user.created and user.updated events via Svix webhook handler.
`,
    },
    beforeAfterDiff: {
      bad: `// Incomplete route matcher leaving internal admin API endpoints unauthenticated`,
      good: `// Strict matcher with default deny policy and explicit public route exceptions`,
      explanation: "Secures all Next.js routes by default with explicit organization permission gates.",
    },
  },
  {
    id: "no-idors-ownership-check",
    name: "IDOR Prevention & Ownership Verification",
    description: "Mandates tenant-scoped queries, nanoid obfuscation, and permission checks.",
    category: "skill",
    domainCategory: "Auth & Security",
    tags: ["security", "idor", "ownership", "tenant"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Insecure Direct Object Reference (IDOR) data exposure across users",
    bestFor: "All multi-tenant API routes and data mutations",
    skill: {
      slug: "no-idors-ownership-check",
      content: `---
name: no-idors-ownership-check
description: Mandatory pattern for enforcing tenant ownership on all database operations
---

# IDOR Prevention Policy

## Invariants
1. Every query filtering by resource ID must also filter by authenticated owner or tenant ID.
2. Never expose auto-incrementing sequential integers; use UUID or prefixed nanoid.
3. Test multi-tenant isolation by attempting cross-user resource access in unit tests.
`,
    },
    beforeAfterDiff: {
      bad: `SELECT * FROM invoices WHERE id = $1; // Vulnerable to ID guessing`,
      good: `SELECT * FROM invoices WHERE id = $1 AND tenant_id = $2; // Scoped to tenant`,
      explanation: "Guarantees resource access is always bounded by authenticated ownership.",
    },
  },
  {
    id: "rate-limit-and-bot-protection",
    name: "Rate Limiting & Bot Protection",
    description: "Protects public API routes and AI endpoints from wallet-draining abuse.",
    category: "skill",
    domainCategory: "Auth & Security",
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
1. Enforce IP sliding window rate limits on public endpoints using Upstash Redis.
2. Cap per-user daily token allocations on AI proxy routes.
3. Embed invisible honeypot fields on forms to trap automated bots.
`,
    },
    beforeAfterDiff: {
      bad: `// Naked OpenAI endpoint reachable without authentication or rate limits`,
      good: `// Sliding-window limited endpoint with spending caps per user identity`,
      explanation: "Applies sliding-window limits and daily spending caps to prevent wallet-draining API abuse.",
    },
  },
  {
    id: "csp-and-security-headers",
    name: "Content Security Policy & HTTP Headers",
    description: "HSTS, X-Content-Type-Options, strict CSP directives, and frameguard protections.",
    category: "skill",
    domainCategory: "Auth & Security",
    tags: ["security", "csp", "headers", "xss"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Cross-Site Scripting (XSS), clickjacking in iframes & MIME-type sniffing",
    bestFor: "Production web applications handling sensitive user data and authentication",
    skill: {
      slug: "csp-and-security-headers",
      content: `---
name: csp-and-security-headers
description: Strict HTTP response headers and Content Security Policy configuration
---

# CSP & Security Headers

## Header Standards
1. Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-...'.
2. X-Frame-Options: DENY to prevent clickjacking.
3. Strict-Transport-Security: max-age=63072000; includeSubDomains; preload.
4. X-Content-Type-Options: nosniff.
`,
    },
    beforeAfterDiff: {
      bad: `// Next.js config without security headers leaves site open to iframe clickjacking`,
      good: `// Strict security headers configured in next.config.ts`,
      explanation: "Configures industry-standard security headers to defend against browser exploits.",
    },
  },

  // --- Payments & Growth (4) ---
  {
    id: "stripe-webhook-idempotency",
    name: "Stripe Webhook Idempotency & Security",
    description: "Enforces stripe.webhooks.constructEvent signature verification and idempotent DB writes.",
    category: "skill",
    domainCategory: "Payments & Billing",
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
1. Pass raw request body buffer to stripe.webhooks.constructEvent.
2. Record event.id in unique database ledger before mutating customer state.
3. Return 200 OK immediately if event was already processed.
`,
    },
    beforeAfterDiff: {
      bad: `// Parsing JSON body without signature verification and duplicate event checks`,
      good: `// Verified HMAC signature with duplicate event ledger check before fulfillment`,
      explanation: "Verifies HMAC signatures and records event IDs in a unique ledger to prevent duplicate processing.",
    },
  },
  {
    id: "stripe-checkout-portal",
    name: "Stripe Checkout & Billing Portal Flow",
    description: "Redirect-based hosted checkout sessions, customer portal links, and price tier maps.",
    category: "skill",
    domainCategory: "Payments & Billing",
    tags: ["stripe", "checkout", "portal", "billing"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "PCI compliance exposure and broken billing management redirection links",
    bestFor: "SaaS subscriptions and self-serve upgrade/downgrade workflows",
    skill: {
      slug: "stripe-checkout-portal",
      content: `---
name: stripe-checkout-portal
description: Implementation of Stripe Checkout sessions and Customer Billing Portal redirection
---

# Stripe Checkout & Portal Flow

## Rules
1. Create Checkout session with client_reference_id matching authenticated user ID.
2. Direct customers to Stripe Customer Portal for payment method and invoice updates.
3. Validate price IDs against server-side whitelist before initiating session.
`,
    },
    beforeAfterDiff: {
      bad: `// Accepting raw client-supplied payment amounts or custom price IDs`,
      good: `// Whitelisted server-side price ID lookup linked to authenticated customer ID`,
      explanation: "Delegates payment handling securely to Stripe hosted portals with validated price IDs.",
    },
  },
  {
    id: "transactional-email-resend",
    name: "Transactional Email Engine with Resend",
    description: "React Email component templates, deliverability testing, and bounce handling.",
    category: "skill",
    domainCategory: "Payments & Billing",
    tags: ["email", "resend", "react-email", "deliverability"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "HTML rendering inconsistencies in Outlook/Gmail & spam folder delivery",
    bestFor: "Welcome emails, password resets, and team invite notifications",
    skill: {
      slug: "transactional-email-resend",
      content: `---
name: transactional-email-resend
description: Crafting responsive email templates with React Email and dispatching through Resend
---

# Transactional Email Engine

## Principles
1. Build email templates using @react-email/components for cross-client compatibility.
2. Provide plain text fallback for every sent email.
3. Use verified custom domains with SPF, DKIM, and DMARC DNS records.
`,
    },
    beforeAfterDiff: {
      bad: `// Handcrafted raw HTML string email that renders broken in Microsoft Outlook`,
      good: `// Structured React Email components with inline CSS and plain text fallback`,
      explanation: "Generates bulletproof email HTML compatible with all major email clients.",
    },
  },
  {
    id: "posthog-funnel-telemetry",
    name: "PostHog Funnel & Event Telemetry",
    description: "Custom event naming conventions, conversion funnel tracking, and privacy scrubbing.",
    category: "skill",
    domainCategory: "Product & Analytics",
    tags: ["posthog", "telemetry", "analytics", "tracking"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Disorganized event spam, lost conversion drop-offs & leaked customer PII",
    bestFor: "Measuring signup funnels, feature adoption, and onboarding steps",
    skill: {
      slug: "posthog-funnel-telemetry",
      content: `---
name: posthog-funnel-telemetry
description: Event tracking standards, funnel instrumentation, and PII anonymization with PostHog
---

# PostHog Funnel & Event Telemetry

## Standards
1. Use noun_verb event naming: user_signed_up, checkout_completed.
2. Scrub passwords, credit cards, and tokens before dispatching event properties.
3. Identify users only after explicit authentication with hashed IDs.
`,
    },
    beforeAfterDiff: {
      bad: `posthog.capture("clicked", { card_number: "4111..." }); // Leaks credit card data!`,
      good: `posthog.capture("checkout_completed", { plan: "pro", tier: "annual" });`,
      explanation: "Applies clean event taxonomy while guaranteeing sensitive PII is never captured.",
    },
  },

  // --- Agentic Workflow, QA & DevOps (10) ---
  {
    id: "superpowers-plan-then-build",
    name: "Superpowers Plan-Then-Build Methodology",
    description: "Two-stage agent discipline: produce verified architecture spec before editing any source file.",
    category: "skill",
    domainCategory: "AI & Agents",
    tags: ["process", "planning", "agent", "discipline"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Agent thrashing, circular refactoring loops & half-finished broken code changes",
    bestFor: "Every significant feature implementation and multi-file code task",
    skill: {
      slug: "superpowers-plan-then-build",
      content: `---
name: superpowers-plan-then-build
description: Enforce structured multi-phase execution (Plan -> Build -> Audit) across all agent tasks
---

# Superpowers Plan-Then-Build Methodology

## Protocol
1. Stage 1 (Plan): Inspect files, enumerate invariants, identify risks, and draft plan.
2. Stage 2 (Build): Implement changes incrementally; run unit tests after each unit.
3. Stage 3 (Audit): Verify typecheck, test suite, and run adversarial red-team critique.
`,
    },
    beforeAfterDiff: {
      bad: `// Agent immediately starts editing files across packages without planning`,
      good: `// Agent formulates written plan first, reviews constraints, and executes systematically`,
      explanation: "Eliminates chaotic code thrashing by separating planning from execution.",
    },
  },
  {
    id: "persistent-plan-and-memory",
    name: "Persistent Plan & Memory Architecture",
    description: "Forces the agent to maintain tasks/todo.md and ARCHITECTURE.md across long sessions.",
    category: "skill",
    domainCategory: "AI & Agents",
    tags: ["workflow", "memory", "planning", "productivity"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Context amnesia, forgotten subtasks & repetitive circular work across agent turns",
    bestFor: "Long-running multi-day projects and complex multi-file refactors",
    skill: {
      slug: "persistent-plan-and-memory",
      content: `---
name: persistent-plan-and-memory
description: Enforce persistent file-based task tracking and architectural memory across long sessions
---

# Persistent Plan & Memory Protocol

## Protocol
1. Maintain tasks/todo.md checklist at repository root.
2. Maintain ARCHITECTURE.md with key architectural invariants.
3. Read status at start of turn; mark items complete only upon verification.
`,
    },
    beforeAfterDiff: {
      bad: `// Agent runs in circles re-reading files and forgetting completed subtasks`,
      good: `// Persistent tasks/todo.md updated incrementally after each verified step`,
      explanation: "Keeps a persistent file ledger on disk so the agent never loses its place.",
    },
  },
  {
    id: "tdd-and-red-team-loop",
    name: "TDD & Red Team Verification Loop",
    description: "Writes failing tests first, verifies in Playwright, and runs a security self-critique.",
    category: "skill",
    domainCategory: "Testing & QA",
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
1. Write failing test first (Red) exposing the desired behavior.
2. Minimal implementation to make the test pass (Green).
3. Adversarial red-team attack: test edge cases, race conditions, and malformed inputs.
`,
    },
    beforeAfterDiff: {
      bad: `// Developer writes code and test simultaneously without verifying test failure`,
      good: `// Red test reproduces bug -> Green fix -> Adversarial attack suite verifying edge cases`,
      explanation: "Enforces red-green-refactor with an adversarial critique stage before completion.",
    },
  },
  {
    id: "playwright-e2e-verify",
    name: "Playwright E2E Verification",
    description: "Reliable browser test execution, isolated ephemeral fixtures, and flaky-free assertions.",
    category: "skill",
    domainCategory: "Testing & QA",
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
1. Locate elements by accessible user-facing roles (getByRole, getByLabel).
2. Use web-first assertions (await expect(locator).toBeVisible()).
3. Run each test in isolated browser context with fresh storage.
`,
    },
    beforeAfterDiff: {
      bad: `await page.waitForTimeout(3000); await page.click(".btn-submit"); // Flaky!`,
      good: `await expect(page.getByRole("button", { name: "Submit" })).toBeEnabled();`,
      explanation: "Replaces flaky setTimeout sleeps with resilient web-first auto-waiting assertions.",
    },
  },
  {
    id: "webapp-visual-regression",
    name: "Webapp Visual Regression Testing",
    description: "Automated screenshot diffing across viewports, dark/light modes, and font rendering.",
    category: "skill",
    domainCategory: "Testing & QA",
    tags: ["visual", "testing", "regression", "screenshots"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Unintended CSS layout breaks, overlapping text & broken responsive viewports",
    bestFor: "Design system components, marketing layouts, and dashboard tables",
    skill: {
      slug: "webapp-visual-regression",
      content: `---
name: webapp-visual-regression
description: Visual pixel-diff regression testing using Playwright screenshot comparisons
---

# Webapp Visual Regression Protocol

## Steps
1. Capture reference screenshots at standard mobile (390px) and desktop (1280px) widths.
2. Disable CSS animations and freeze clock before snapping screenshots.
3. Compare diffs against master baseline with 0.1% pixel threshold tolerance.
`,
    },
    beforeAfterDiff: {
      bad: `// Subtle CSS change breaks navigation bar on tablet viewports undetected`,
      good: `// Automated visual diff flags 12px overlapping container before merge`,
      explanation: "Catches subtle styling and alignment bugs before they reach end users.",
    },
  },
  {
    id: "structured-observability",
    name: "Structured Observability & Error Boundaries",
    description: "Adds /api/health endpoint, structured JSON logging, and scrubbed error boundaries.",
    category: "skill",
    domainCategory: "DevOps & Observability",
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
1. Expose unauthenticated /api/health endpoint checking database and dependencies.
2. Format server logs as structured JSON with level, traceId, and timestamp.
3. Scrub sensitive tokens and PII before dispatching to Sentry.
`,
    },
    beforeAfterDiff: {
      bad: `console.log("Failed request:", req.headers, err); // Leaks authorization headers`,
      good: `logger.error({ event: "order_failed", error: err.message, traceId });`,
      explanation: "Eliminates chaotic console logs with standardized JSON telemetry and automatic PII sanitization.",
    },
  },
  {
    id: "zero-downtime-deploy-checklist",
    name: "Zero-Downtime Deploy Checklist",
    description: "Audits env vars, migrations, and build output before production deploy.",
    category: "skill",
    domainCategory: "Cloud & Deployment",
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
1. Verify database changes are non-breaking (expand and contract pattern).
2. Run vibe doctor to confirm all {env:VAR} keys exist in production.
3. Test dry-run production build (npm run build) with zero warnings.
`,
    },
    beforeAfterDiff: {
      bad: `ALTER TABLE users DROP COLUMN email; // Causes instant 500 crashes on active traffic`,
      good: `// Safe multi-stage deployment: add new column, sync writes, backfill, drop old column`,
      explanation: "Guides database and API changes through non-breaking expand-and-contract deployment phases.",
    },
  },
  {
    id: "docker-multi-stage-build",
    name: "Docker Multi-Stage Optimization",
    description: "Layer caching, non-root user execution, distroless minimal images, and healthchecks.",
    category: "skill",
    domainCategory: "Cloud & Deployment",
    tags: ["docker", "containers", "security", "optimization"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Gigabyte-sized images, root container exploits & slow CI build cache misses",
    bestFor: "Production Next.js, Node.js, and Go microservice containerization",
    skill: {
      slug: "docker-multi-stage-build",
      content: `---
name: docker-multi-stage-build
description: Best practices for lean, secure multi-stage Docker builds with standalone Next.js
---

# Docker Multi-Stage Build

## Principles
1. Separate builder stage from minimal production runtime runner.
2. Run as non-root user (USER nodejs / USER 1001).
3. Use Next.js output: "standalone" for 50MB minimal container images.
`,
    },
    beforeAfterDiff: {
      bad: `FROM node:20\nCOPY . .\nRUN npm install\nCMD ["npm", "start"] // 1.2GB image running as root!`,
      good: `FROM node:20-alpine AS runner\nUSER nodejs\nCOPY --chown=nodejs:nodejs .next/standalone ./\nCMD ["node", "server.js"] // 65MB secure image`,
      explanation: "Creates minimal, hardened production images that run as non-root users.",
    },
  },
  {
    id: "expo-react-native-arch",
    name: "Expo & React Native Mobile Architecture",
    description: "Expo Router, offline-first sync, deep linking, and native module bridging.",
    category: "skill",
    domainCategory: "Frontend & UI",
    tags: ["mobile", "expo", "react-native", "ios", "android"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Native build crashes, broken deep link routes & unhandled offline network states",
    bestFor: "Cross-platform iOS and Android mobile app development with Expo",
    skill: {
      slug: "expo-react-native-arch",
      content: `---
name: expo-react-native-arch
description: Clean architecture patterns for Expo Router, safe areas, and offline-first data caching
---

# Expo & React Native Architecture

## Rules
1. Structure navigation using file-based Expo Router with typed routes.
2. Wrap mobile screens in SafeAreaView to avoid notch and navigation bar clipping.
3. Cache local data with MMKV or SQLite for instant offline availability.
`,
    },
    beforeAfterDiff: {
      bad: `// Mobile screen with unhandled notch clipping and broken deep links`,
      good: `// Safe area inset padding with typed Expo Router navigation`,
      explanation: "Applies safe-area insets and typed navigation to prevent mobile rendering glitches.",
    },
  },
  {
    id: "vitest-unit-integration-suite",
    name: "Vitest Unit & Integration Rig",
    description: "Fast in-memory unit tests, mock isolation, coverage thresholds, and snapshot tests.",
    category: "skill",
    domainCategory: "Testing & QA",
    tags: ["vitest", "unit-tests", "mocking", "coverage"],
    tokenWeight: "0 tokens · On-Demand",
    prevents: "Slow testing feedback loops, mock pollution across tests & missing coverage",
    bestFor: "TypeScript library packages, utilities, and backend business logic",
    skill: {
      slug: "vitest-unit-integration-suite",
      content: `---
name: vitest-unit-integration-suite
description: High-performance unit testing protocols using Vitest with strict mock isolation
---

# Vitest Unit & Integration Rig

## Standards
1. Isolate test side-effects; use afterEach(() => vi.restoreAllMocks()).
2. Test pure domain functions with parameterized test.each().
3. Enforce 90%+ branch coverage on authentication and financial calculations.
`,
    },
    beforeAfterDiff: {
      bad: `// Tests share global mutable state, causing nondeterministic test failures`,
      good: `// Isolated test contexts with automatic teardown and deterministic fixtures`,
      explanation: "Guarantees deterministic, fast test execution without side-effect leakage.",
    },
  },
];
