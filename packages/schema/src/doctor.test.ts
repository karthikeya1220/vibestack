import { describe, expect, it } from "vitest";
import { doctorOptionsSchema, doctorReportSchema } from "./doctor";

describe("doctor schemas", () => {
  it("validates doctor options", () => {
    const opts = doctorOptionsSchema.parse({});
    expect(opts.root).toBe(".");
    expect(doctorOptionsSchema.parse({ root: "/custom" }).root).toBe("/custom");
  });

  it("validates doctor report schema", () => {
    const report = doctorReportSchema.parse({
      healthy: true,
      checks: [
        {
          category: "env",
          name: "API_KEY",
          status: "ok",
          message: "SET in .env",
          hint: "Get key at https://example.com",
        },
      ],
    });
    expect(report.healthy).toBe(true);
    expect(report.checks).toHaveLength(1);
  });
});
