import { NextResponse } from "next/server";
import { registryStore } from "@/lib/registry-store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const stack = await registryStore.get(slug);
  if (!stack) {
    return NextResponse.json(
      { error: `Stack with slug "${slug}" not found in registry` },
      { status: 404 },
    );
  }

  // Return the raw Manifest JSON directly so vibe add can install it natively
  return NextResponse.json(stack.manifest);
}
