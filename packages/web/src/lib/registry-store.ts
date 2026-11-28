import { lintManifest } from "@vibestack/linter";
import { ManifestSchema, type LintReport, type Manifest } from "@vibestack/schema";
import { STARTER_PRESETS, buildManifestFromSelection } from "../data/catalog";

export interface StoredStack {
  slug: string;
  name: string;
  description: string;
  manifest: Manifest;
  report: LintReport;
  createdAt: string;
  updatedAt: string;
}

// In-memory store fallback initialized with seeded starter presets
const memoryStore = new Map<string, StoredStack>();

function initializeSeeds(): void {
  if (memoryStore.size > 0) return;

  for (const preset of STARTER_PRESETS) {
    const manifest = buildManifestFromSelection({
      name: preset.name,
      slug: preset.slug,
      version: preset.version,
      description: preset.description,
      selectedMcps: preset.mcps,
      selectedSkills: preset.skills,
      selectedRules: preset.rules,
      prompts: preset.prompts,
      envHints: preset.envHints,
    });
    const report = lintManifest(manifest);
    const now = new Date().toISOString();

    const record: StoredStack = {
      slug: manifest.slug,
      name: manifest.name,
      description: manifest.description,
      manifest,
      report,
      createdAt: now,
      updatedAt: now,
    };

    memoryStore.set(manifest.slug, record);

    // Also alias nextjs-supabase-saas if this is the SaaS preset
    if (preset.id === "fullstack-saas") {
      const saasManifest = { ...manifest, slug: "nextjs-supabase-saas" };
      memoryStore.set("nextjs-supabase-saas", {
        ...record,
        slug: "nextjs-supabase-saas",
        manifest: saasManifest,
      });
    }
  }
}

// Ensure seeds are initialized
initializeSeeds();

function isSupabaseConfigured(): boolean {
  return (
    typeof process.env["NEXT_PUBLIC_SUPABASE_URL"] === "string" &&
    process.env["NEXT_PUBLIC_SUPABASE_URL"].trim() !== "" &&
    typeof process.env["SUPABASE_SERVICE_ROLE_KEY"] === "string" &&
    process.env["SUPABASE_SERVICE_ROLE_KEY"].trim() !== ""
  );
}

function checkProductionGuard(): void {
  // During next build static prerendering (phase-production-build),
  // Next.js generates static page shells without requiring live database access.
  if (process.env["NEXT_PHASE"] === "phase-production-build") {
    return;
  }

  // In production runtime (deployed containers/serverless),
  // missing database credentials must fail loudly to prevent silent ephemeral data loss.
  if (process.env.NODE_ENV === "production" && !isSupabaseConfigured()) {
    throw new Error(
      "Production configuration error: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured in production runtime. Ephemeral in-memory fallback is strictly disabled in production to prevent silent data loss.",
    );
  }
}

export const registryStore = {
  async list(): Promise<StoredStack[]> {
    checkProductionGuard();
    initializeSeeds();
    if (!isSupabaseConfigured()) {
      return Array.from(memoryStore.values()).sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
    }

    try {
      const url = `${process.env["NEXT_PUBLIC_SUPABASE_URL"]}/rest/v1/stacks?select=*`;
      const res = await fetch(url, {
        headers: {
          apikey: process.env["SUPABASE_SERVICE_ROLE_KEY"]!,
          Authorization: `Bearer ${process.env["SUPABASE_SERVICE_ROLE_KEY"]}`,
        },
      });
      if (!res.ok) throw new Error(`Supabase query failed: ${res.status}`);
      const data = (await res.json()) as Array<{
        slug: string;
        name: string;
        description: string;
        manifest: Manifest;
        report: LintReport;
        created_at: string;
        updated_at: string;
      }>;
      return data.map((item) => ({
        slug: item.slug,
        name: item.name,
        description: item.description,
        manifest: item.manifest,
        report: item.report,
        createdAt: item.created_at,
        updatedAt: item.updated_at,
      }));
    } catch (err) {
      if (process.env.NODE_ENV === "production") {
        throw new Error(
          `Production database failure in registryStore.list(): ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      // Graceful fallback to memory store if database is unreachable in non-prod
      return Array.from(memoryStore.values());
    }
  },

  async get(slug: string): Promise<StoredStack | null> {
    checkProductionGuard();
    initializeSeeds();
    if (!isSupabaseConfigured()) {
      return memoryStore.get(slug) ?? null;
    }

    try {
      const url = `${process.env["NEXT_PUBLIC_SUPABASE_URL"]}/rest/v1/stacks?slug=eq.${encodeURIComponent(slug)}&select=*`;
      const res = await fetch(url, {
        headers: {
          apikey: process.env["SUPABASE_SERVICE_ROLE_KEY"]!,
          Authorization: `Bearer ${process.env["SUPABASE_SERVICE_ROLE_KEY"]}`,
        },
      });
      if (!res.ok) throw new Error(`Supabase query failed: ${res.status}`);
      const data = (await res.json()) as Array<{
        slug: string;
        name: string;
        description: string;
        manifest: Manifest;
        report: LintReport;
        created_at: string;
        updated_at: string;
      }>;
      const first = data[0];
      if (!first) return memoryStore.get(slug) ?? null;
      return {
        slug: first.slug,
        name: first.name,
        description: first.description,
        manifest: first.manifest,
        report: first.report,
        createdAt: first.created_at,
        updatedAt: first.updated_at,
      };
    } catch (err) {
      if (process.env.NODE_ENV === "production") {
        throw new Error(
          `Production database failure in registryStore.get(): ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      return memoryStore.get(slug) ?? null;
    }
  },

  async save(manifestInput: unknown): Promise<StoredStack> {
    checkProductionGuard();
    initializeSeeds();
    const manifest = ManifestSchema.parse(manifestInput);
    const report = lintManifest(manifest);

    if (!report.passed) {
      throw new Error(
        `cannot publish stack "${manifest.name}": failed production readiness lint with score ${report.score}/100 (grade ${report.grade})`,
      );
    }

    const now = new Date().toISOString();
    const existing = memoryStore.get(manifest.slug);
    const record: StoredStack = {
      slug: manifest.slug,
      name: manifest.name,
      description: manifest.description,
      manifest,
      report,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    memoryStore.set(manifest.slug, record);

    if (isSupabaseConfigured()) {
      try {
        const url = `${process.env["NEXT_PUBLIC_SUPABASE_URL"]}/rest/v1/stacks`;
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Prefer: "resolution=merge-duplicates",
            apikey: process.env["SUPABASE_SERVICE_ROLE_KEY"]!,
            Authorization: `Bearer ${process.env["SUPABASE_SERVICE_ROLE_KEY"]}`,
          },
          body: JSON.stringify({
            slug: record.slug,
            name: record.name,
            description: record.description,
            manifest: record.manifest,
            report: record.report,
            created_at: record.createdAt,
            updated_at: record.updatedAt,
          }),
        });
        if (!res.ok) {
          throw new Error(`Supabase save failed: ${res.status}`);
        }
      } catch (err) {
        if (process.env.NODE_ENV === "production") {
          throw new Error(
            `Production database failure in registryStore.save(): ${err instanceof Error ? err.message : String(err)}`,
          );
        }
        // In non-prod dev/test, in-memory already updated
      }
    }

    return record;
  },
};
