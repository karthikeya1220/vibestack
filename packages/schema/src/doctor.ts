import { z } from "zod";

export const doctorOptionsSchema = z.object({
  root: z.string().default("."),
});
export type DoctorOptions = z.infer<typeof doctorOptionsSchema>;

export const doctorCheckStatusSchema = z.enum(["ok", "missing", "invalid"]);
export type DoctorCheckStatus = z.infer<typeof doctorCheckStatusSchema>;

export const doctorCheckItemSchema = z.object({
  category: z.enum(["env", "mcp-binary", "mcp-remote"]),
  name: z.string(),
  status: doctorCheckStatusSchema,
  message: z.string(),
  hint: z.string().optional(),
});
export type DoctorCheckItem = z.infer<typeof doctorCheckItemSchema>;

export const doctorReportSchema = z.object({
  healthy: z.boolean(),
  checks: z.array(doctorCheckItemSchema),
});
export type DoctorReport = z.infer<typeof doctorReportSchema>;
