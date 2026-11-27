import { NextResponse } from "next/server";
import { ManifestSchema } from "@vibestack/schema";
import { lintManifest } from "@vibestack/linter";
import { registryStore } from "@/lib/registry-store";

export async function GET() {
  const stacks = await registryStore.list();
  return NextResponse.json({ stacks });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as unknown;
    const parsed = ManifestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid stack manifest schema", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const report = lintManifest(parsed.data);
    if (!report.passed) {
      return NextResponse.json(
        {
          error: "Stack failed production readiness lint and cannot be published to the registry.",
          report,
        },
        { status: 422 },
      );
    }

    const stack = await registryStore.save(parsed.data);
    return NextResponse.json({ stack }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to publish stack";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
