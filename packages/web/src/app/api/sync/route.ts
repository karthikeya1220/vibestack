import { NextResponse } from "next/server";
import { syncExternalRegistry, type ExternalSyncEntry } from "@/lib/directory-sync";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const entries = Array.isArray(body)
      ? (body as ExternalSyncEntry[])
      : Array.isArray(body.entries)
        ? (body.entries as ExternalSyncEntry[])
        : null;

    if (!entries) {
      return NextResponse.json(
        { error: "Expected an array of entries or { entries: [...] }" },
        { status: 400 },
      );
    }

    const result = await syncExternalRegistry(entries);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal sync failure" },
      { status: 500 },
    );
  }
}
