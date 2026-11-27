import { lintManifest } from "@vibestack/linter";
import {
  ManifestSchema,
  type LintReport,
  type Manifest,
  type ManifestRule,
  type ManifestSkill,
  type McpServer,
} from "@vibestack/schema";

export interface GitHubRepoRef {
  owner: string;
  repo: string;
}

export interface ImportGitHubOptions {
  repoUrl: string;
  token?: string;
  fetcher?: typeof fetch;
}

export interface ImportGitHubResult {
  manifest: Manifest;
  report: LintReport;
  importedFiles: string[];
}

/** Parses `https://github.com/<owner>/<repo>` into owner and repo name. */
export function parseGitHubUrl(url: string): GitHubRepoRef {
  try {
    const parsed = new URL(url.trim());
    if (parsed.hostname !== "github.com" && parsed.hostname !== "www.github.com") {
      throw new Error("Hostname must be github.com");
    }
    const segments = parsed.pathname
      .replace(/^\/+|\/+$/g, "")
      .replace(/\.git$/i, "")
      .split("/");
    const owner = segments[0];
    const repo = segments[1];
    if (!owner || !repo) {
      throw new Error("Missing owner or repository segment");
    }
    return { owner, repo };
  } catch {
    throw new Error(
      `invalid GitHub repository URL "${url}" (expected https://github.com/<owner>/<repo>)`,
    );
  }
}

interface GitHubTreeItem {
  path: string;
  type: string;
  sha?: string;
  url?: string;
}

interface GitHubTreeResponse {
  tree: GitHubTreeItem[];
  truncated?: boolean;
}

/** Pure parser & normalizer for GitHub repo trees and configuration files. */
export async function importGitHubRepo(options: ImportGitHubOptions): Promise<ImportGitHubResult> {
  const { owner, repo } = parseGitHubUrl(options.repoUrl);
  const fetchImpl = options.fetcher ?? fetch;

  const headers: Record<string, string> = {
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "VibeStack-Importer",
  };
  if (options.token) {
    headers["Authorization"] = `Bearer ${options.token}`;
  }

  // 1. Fetch recursive tree
  const treeUrl = `https://api.github.com/repos/${owner}/${repo}/git/trees/HEAD?recursive=1`;
  const treeRes = await fetchImpl(treeUrl, { headers });
  if (!treeRes.ok) {
    throw new Error(
      `failed to fetch repository tree for ${owner}/${repo}: HTTP ${treeRes.status} ${treeRes.statusText}`,
    );
  }

  const treeData = (await treeRes.json()) as GitHubTreeResponse;
  const files = treeData.tree.filter((item) => item.type === "blob");

  // Helper to fetch raw content
  const fetchFile = async (filePath: string): Promise<string> => {
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/HEAD/${filePath}`;
    const res = await fetchImpl(rawUrl, {
      headers: options.token ? { Authorization: `Bearer ${options.token}` } : {},
    });
    if (!res.ok) {
      throw new Error(`failed to fetch ${filePath}: HTTP ${res.status}`);
    }
    return res.text();
  };

  const importedFiles: string[] = [];
  const skills: ManifestSkill[] = [];
  const rules: ManifestRule[] = [];
  const mcps: Record<string, McpServer> = {};
  const env: Record<string, string> = {};

  // 2. Discover and parse SKILL.md files
  const skillEntries = files.filter((f) => f.path.endsWith("/SKILL.md") || f.path === "SKILL.md");
  for (const entry of skillEntries) {
    const content = await fetchFile(entry.path);
    importedFiles.push(entry.path);

    const parts = entry.path.split("/");
    const parent = parts.length > 1 ? parts[parts.length - 2] : "skill";
    const rawSlug = parent?.toLowerCase().replace(/[^a-z0-9-]/g, "-") || "skill";
    const slug = rawSlug.replace(/^-+|-+$/g, "") || "skill";

    skills.push({
      slug,
      content,
    });
  }

  // 3. Discover and parse Rules files
  const ruleEntries = files.filter(
    (f) =>
      f.path === "AGENTS.md" ||
      f.path.startsWith(".cursor/rules/") ||
      f.path.startsWith(".agents/rules/"),
  );
  for (const entry of ruleEntries) {
    const content = await fetchFile(entry.path);
    importedFiles.push(entry.path);

    const filename = entry.path.split("/").pop() ?? "rule";
    const basename = filename.replace(/\.(mdc|md)$/i, "");
    const rawSlug = basename.toLowerCase().replace(/[^a-z0-9-]/g, "-");
    const slug = rawSlug.replace(/^-+|-+$/g, "") || "rule";

    rules.push({
      slug,
      content,
    });
  }

  // 4. Discover and parse MCP configuration files
  const mcpConfigs = [
    "vibestack.json",
    "mcp.json",
    ".mcp.json",
    ".cursor/mcp.json",
    ".agents/mcp_config.json",
    "opencode.json",
  ];
  const foundMcpFiles = files.filter((f) => mcpConfigs.includes(f.path));

  for (const entry of foundMcpFiles) {
    const rawJson = await fetchFile(entry.path);
    importedFiles.push(entry.path);
    try {
      const data = JSON.parse(rawJson) as Record<string, unknown>;

      // Normalize either mcpServers: Record<string, ...> or mcp: Record<string, ...>
      const candidateServers =
        (data["mcpServers"] as Record<string, unknown> | undefined) ??
        (data["mcp"] as Record<string, unknown> | undefined) ??
        {};

      for (const [serverName, serverVal] of Object.entries(candidateServers)) {
        if (typeof serverVal !== "object" || serverVal === null) continue;
        const s = serverVal as Record<string, unknown>;

        if ("url" in s && typeof s["url"] === "string") {
          mcps[serverName] = {
            type: "remote",
            url: s["url"],
            ...(typeof s["headers"] === "object" && s["headers"] !== null
              ? { headers: s["headers"] as Record<string, string> }
              : {}),
          };
        } else if ("command" in s && typeof s["command"] === "string") {
          mcps[serverName] = {
            type: "local",
            command: s["command"],
            ...(Array.isArray(s["args"]) ? { args: s["args"].filter((a): a is string => typeof a === "string") } : {}),
            ...(typeof s["env"] === "object" && s["env"] !== null
              ? { env: s["env"] as Record<string, string> }
              : {}),
          };
        }
      }
    } catch {
      // Ignore unparseable JSON files
    }
  }

  // 5. Extract env references from MCP servers so they are declared in manifest.env
  const ENV_REF_REGEX = /\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\{env:([A-Za-z_][A-Za-z0-9_]*)\}/g;
  for (const [sName, server] of Object.entries(mcps)) {
    const scanText = (text: string) => {
      for (const match of text.matchAll(ENV_REF_REGEX)) {
        const varName = match[1] ?? match[2];
        if (varName && !env[varName]) {
          env[varName] = `Required by ${sName}`;
        }
      }
    };

    if (server.type === "local") {
      server.args?.forEach(scanText);
      if (server.env) Object.values(server.env).forEach(scanText);
    } else {
      if (server.headers) Object.values(server.headers).forEach(scanText);
    }
  }

  // Fallback defaults if repo was sparse
  const slugClean = repo.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+|-+$/g, "") || "imported-stack";

  const manifest = ManifestSchema.parse({
    name: `${owner}/${repo}`,
    slug: slugClean,
    version: "1.0.0",
    description: `Imported multi-agent stack from https://github.com/${owner}/${repo}`,
    mcps,
    skills,
    rules,
    env,
  });

  const report = lintManifest(manifest);

  return {
    manifest,
    report,
    importedFiles,
  };
}
