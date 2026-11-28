import { lintManifest } from "@vibestack/linter";
import { ManifestSchema, type LintReport, type Manifest } from "@vibestack/schema";
import { registryStore } from "./registry-store";

export interface ExternalSyncEntry {
  sourceUrl: string;
  manifest: unknown;
}

export interface SyncResult {
  synced: Array<{
    slug: string;
    name: string;
    score: number;
    grade: string;
  }>;
  quarantined: Array<{
    sourceUrl: string;
    reason: string;
    score?: number;
    grade?: string;
    findings?: LintReport["findings"];
  }>;
  totalEvaluated: number;
  totalSynced: number;
  totalQuarantined: number;
}

/**
 * Quarantine Threshold & Admission Policy:
 *
 * To be admitted into the VibeStack public registry store, a submitted manifest must:
 * 1. Schema Gate: Strictly validate against `ManifestSchema` (Zod).
 * 2. Security Gate: Pass `@vibestack/linter` with zero `error`-severity findings:
 *    - No hardcoded secrets (`no-hardcoded-secrets`)
 *    - No destructive shell commands across all flag permutations (`no-destructive-shell`)
 *    - No prompt injections or agent hijacking hooks (`no-prompt-injection`)
 *    - No insecure remote HTTP transports (`https-only-remote-mcp`)
 *    - No unverified remote script executions (`trusted-package-provenance`)
 * 3. Quality & Score Gate: Attain a minimum score of 90/100 (Grade A).
 *
 * Tolerance for Warnings:
 * Stacks scoring 90–99 with non-blocking warnings (e.g. missing `-y` on npx,
 * undeclared environment variables that deduct <= 10 points) are admitted, and
 * itemized findings are surfaced to developers. Any error-level finding or cumulative
 * score < 90 triggers immediate quarantine.
 */
export async function syncExternalRegistry(
  entries: ExternalSyncEntry[],
): Promise<SyncResult> {
  const result: SyncResult = {
    synced: [],
    quarantined: [],
    totalEvaluated: entries.length,
    totalSynced: 0,
    totalQuarantined: 0,
  };

  for (const entry of entries) {
    // 1. Schema Validation Gate
    const parseResult = ManifestSchema.safeParse(entry.manifest);
    if (!parseResult.success) {
      result.quarantined.push({
        sourceUrl: entry.sourceUrl,
        reason: `Schema validation failed: ${parseResult.error.issues.map((i) => i.message).join("; ")}`,
      });
      continue;
    }

    const manifest: Manifest = parseResult.data;

    // 2. Deterministic Linter Gate (Must achieve Grade A without violations)
    const report = lintManifest(manifest);
    if (!report.passed || report.grade !== "A" || report.score < 90) {
      result.quarantined.push({
        sourceUrl: entry.sourceUrl,
        reason: `Linter gate failed with Grade ${report.grade} (${report.score}/100)`,
        score: report.score,
        grade: report.grade,
        findings: report.findings,
      });
      continue;
    }

    // 3. Register into VibeStack Registry Store
    await registryStore.save(manifest);
    result.synced.push({
      slug: manifest.slug,
      name: manifest.name,
      score: report.score,
      grade: report.grade,
    });
  }

  result.totalSynced = result.synced.length;
  result.totalQuarantined = result.quarantined.length;
  return result;
}
