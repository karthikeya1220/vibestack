import { z } from "zod";
import { environmentIdSchema } from "./manifest";

/** Result of syncing one config file: created, updated, unchanged, removed, or restored. */
export const fileOutcomeSchema = z.object({
  path: z.string().min(1),
  outcome: z.enum(["created", "updated", "unchanged", "removed", "restored"]),
  backupPath: z.string().min(1).optional(),
  diff: z.string().optional(),
});
export type FileOutcome = z.infer<typeof fileOutcomeSchema>;

/** Report produced by `vibe install` for a single environment. */
export const environmentInstallReportSchema = z.object({
  environment: environmentIdSchema,
  files: z.array(fileOutcomeSchema),
});
export type EnvironmentInstallReport = z.infer<typeof environmentInstallReportSchema>;

/** Per-file sync state produced by `vibe status`. */
export const fileSyncStateSchema = z.object({
  path: z.string().min(1),
  exists: z.boolean(),
  inSync: z.boolean(),
  tampered: z.boolean().optional(),
});
export type FileSyncState = z.infer<typeof fileSyncStateSchema>;

/** Report produced by `vibe status` for a single environment. */
export const environmentStatusReportSchema = z.object({
  environment: environmentIdSchema,
  files: z.array(fileSyncStateSchema),
});
export type EnvironmentStatusReport = z.infer<typeof environmentStatusReportSchema>;

/** Shape of a future health endpoint served by the VibeStack web/API package. */
export const healthCheckSchema = z.object({
  status: z.enum(["healthy", "degraded", "down"]),
  version: z.string().min(1),
  uptimeSeconds: z.number().nonnegative(),
});
export type HealthCheck = z.infer<typeof healthCheckSchema>;

/** Standard error envelope for the future VibeStack API. */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string().min(1),
    message: z.string().min(1),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
