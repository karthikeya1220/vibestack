import { NextResponse } from "next/server";
import { syncExternalRegistry, type ExternalSyncEntry } from "@/lib/directory-sync";

const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 60 seconds
const MAX_REQUESTS_PER_WINDOW = 10;
const syncRequestTimestamps: number[] = [];

function checkRateLimit(): boolean {
  const now = Date.now();
  while (syncRequestTimestamps.length > 0 && syncRequestTimestamps[0]! < now - RATE_LIMIT_WINDOW_MS) {
    syncRequestTimestamps.shift();
  }
  if (syncRequestTimestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }
  syncRequestTimestamps.push(now);
  return true;
}

function checkAuth(request: Request): boolean {
  const syncSecret = process.env["VIBESTACK_SYNC_SECRET"] || process.env["SYNC_SECRET_KEY"];
  if (!syncSecret) {
    // In production, sync endpoint MUST be guarded with a secret
    if (process.env.NODE_ENV === "production") {
      return false;
    }
    return true;
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const customHeader = request.headers.get("x-sync-secret") ?? "";

  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = bearerMatch ? bearerMatch[1]?.trim() : customHeader.trim();

  return token === syncSecret;
}

export async function POST(request: Request) {
  try {
    if (!checkAuth(request)) {
      return NextResponse.json(
        { error: "Unauthorized: Invalid or missing sync authentication secret" },
        { status: 401 },
      );
    }

    if (!checkRateLimit()) {
      return NextResponse.json(
        { error: "Rate limit exceeded: Maximum 10 sync operations per 60 seconds" },
        { status: 429 },
      );
    }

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
