import { NextResponse } from "next/server";
import { buildSingleArtifactManifest } from "@/data/catalog";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ type: string; slug: string }> },
) {
  const { type, slug } = await params;

  if (type !== "mcp" && type !== "skill" && type !== "rule") {
    return NextResponse.json(
      { error: `Invalid artifact type "${type}". Must be "mcp", "skill", or "rule".` },
      { status: 400 },
    );
  }

  const manifest = buildSingleArtifactManifest(type, slug);

  if (!manifest) {
    return NextResponse.json(
      { error: `Artifact "${slug}" of type "${type}" not found in catalog.` },
      { status: 404 },
    );
  }

  return NextResponse.json(manifest);
}
