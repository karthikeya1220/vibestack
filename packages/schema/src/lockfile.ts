import { z } from "zod";
import { environmentIdSchema } from "./manifest";

/** Single file record in vibestack.lock */
export const lockfileEntrySchema = z.object({
  hash: z.string().min(1),
  managedSectionHash: z.string().optional(),
  managedBy: z.string().optional(),
});
export type LockfileEntry = z.infer<typeof lockfileEntrySchema>;

/** Environment configuration lock record */
export const lockfileEnvironmentSchema = z.object({
  files: z.record(z.string().min(1), lockfileEntrySchema),
});
export type LockfileEnvironment = z.infer<typeof lockfileEnvironmentSchema>;

/**
 * vibestack.lock: cryptographic SHA-256 integrity snapshot of installed configs,
 * rules, and skills to detect out-of-band tampering vs configuration drift.
 */
export const lockfileSchema = z.object({
  lockfileVersion: z.literal(1).default(1),
  manifest: z
    .object({
      name: z.string(),
      slug: z.string(),
      version: z.string(),
      contentHash: z.string(),
    })
    .optional(),
  environments: z.record(z.string(), lockfileEnvironmentSchema).default({}),
});
export type Lockfile = z.infer<typeof lockfileSchema>;
