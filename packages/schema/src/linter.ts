import { z } from "zod";

export const lintSeveritySchema = z.enum(["error", "warning", "info"]);
export type LintSeverity = z.infer<typeof lintSeveritySchema>;

/** A single deterministic linter finding. `penalty` is deducted from the score. */
export const lintFindingSchema = z.object({
  ruleId: z.string(),
  severity: lintSeveritySchema,
  path: z.string(),
  message: z.string(),
  penalty: z.number().int().nonnegative(),
  plainEnglish: z.string().optional(),
});
export type LintFinding = z.infer<typeof lintFindingSchema>;

export const contextBudgetStatusSchema = z.enum(["optimal", "heavy", "overloaded"]);
export type ContextBudgetStatus = z.infer<typeof contextBudgetStatusSchema>;

export const contextBudgetSchema = z.object({
  mcpCount: z.number().int().nonnegative(),
  status: contextBudgetStatusSchema,
  estimatedTokens: z.number().int().nonnegative(),
});
export type ContextBudget = z.infer<typeof contextBudgetSchema>;

/** Production readiness report: score (0-100), grade, pass/fail, and findings. */
export const lintReportSchema = z.object({
  score: z.number().int().min(0).max(100),
  grade: z.enum(["A", "B", "C", "D", "F"]),
  passed: z.boolean(),
  findings: z.array(lintFindingSchema),
  contextBudget: contextBudgetSchema.optional(),
});
export type LintReport = z.infer<typeof lintReportSchema>;
