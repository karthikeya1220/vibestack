import { NextResponse } from "next/server";
import { importGitHubRepo } from "@/lib/github-importer";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { repoUrl?: unknown };
    if (typeof body.repoUrl !== "string" || !body.repoUrl.trim()) {
      return NextResponse.json(
        { error: "Missing or invalid repoUrl in request body (expected https://github.com/<owner>/<repo>)" },
        { status: 400 },
      );
    }

    const result = await importGitHubRepo({
      repoUrl: body.repoUrl.trim(),
      token: process.env["GITHUB_TOKEN"],
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error importing GitHub repository";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
