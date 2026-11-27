import { describe, expect, it } from "vitest";
import { importGitHubRepo, parseGitHubUrl } from "./github-importer";

describe("GitHub Importer", () => {
  describe("parseGitHubUrl", () => {
    it("parses standard github URLs", () => {
      expect(parseGitHubUrl("https://github.com/acme/agent-stack")).toEqual({
        owner: "acme",
        repo: "agent-stack",
      });
      expect(parseGitHubUrl("https://github.com/acme/agent-stack.git")).toEqual({
        owner: "acme",
        repo: "agent-stack",
      });
      expect(parseGitHubUrl("https://www.github.com/acme/agent-stack/")).toEqual({
        owner: "acme",
        repo: "agent-stack",
      });
    });

    it("rejects invalid URLs", () => {
      expect(() => parseGitHubUrl("https://gitlab.com/acme/repo")).toThrow(/invalid GitHub repository URL/);
      expect(() => parseGitHubUrl("https://github.com/acme")).toThrow(/invalid GitHub repository URL/);
      expect(() => parseGitHubUrl("not-a-url")).toThrow(/invalid GitHub repository URL/);
    });
  });

  describe("importGitHubRepo", () => {
    it("fetches repo tree, parses skills, rules, and MCPs, and returns scored report", async () => {
      const mockTree = {
        tree: [
          { path: ".agents/skills/deploy-app/SKILL.md", type: "blob" },
          { path: "AGENTS.md", type: "blob" },
          { path: ".agents/mcp_config.json", type: "blob" },
          { path: "src/index.ts", type: "blob" }, // ignored
        ],
      };

      const mockSkill = "---\nname: deploy-app\n---\n\nRun the deployment pipeline.";
      const mockAgents = "# Agents Rules\n\nAlways write tests before shipping.";
      const mockMcp = JSON.stringify({
        mcpServers: {
          context7: {
            command: "npx",
            args: ["-y", "@upstash/context7-mcp@latest"],
          },
        },
      });

      const mockFetcher: typeof fetch = async (input) => {
        const url = String(input);
        if (url.includes("/git/trees/HEAD")) {
          return new Response(JSON.stringify(mockTree), { status: 200 });
        }
        if (url.endsWith(".agents/skills/deploy-app/SKILL.md")) {
          return new Response(mockSkill, { status: 200 });
        }
        if (url.endsWith("AGENTS.md")) {
          return new Response(mockAgents, { status: 200 });
        }
        if (url.endsWith(".agents/mcp_config.json")) {
          return new Response(mockMcp, { status: 200 });
        }
        return new Response("Not found", { status: 404 });
      };

      const result = await importGitHubRepo({
        repoUrl: "https://github.com/vibestack/test-repo",
        fetcher: mockFetcher,
      });

      expect(result.manifest.name).toBe("vibestack/test-repo");
      expect(result.manifest.slug).toBe("test-repo");
      expect(result.importedFiles).toEqual([
        ".agents/skills/deploy-app/SKILL.md",
        "AGENTS.md",
        ".agents/mcp_config.json",
      ]);
      expect(result.manifest.skills).toHaveLength(1);
      expect(result.manifest.skills[0]?.slug).toBe("deploy-app");
      expect(result.manifest.rules).toHaveLength(1);
      expect(result.manifest.rules[0]?.slug).toBe("agents");
      expect(result.manifest.mcps["context7"]).toBeDefined();

      // Scored via lintManifest()
      expect(result.report.score).toBe(100);
      expect(result.report.grade).toBe("A");
      expect(result.report.passed).toBe(true);
    });

    it("detects unsafe patterns and extracts env variables during import", async () => {
      const mockTree = {
        tree: [
          { path: "mcp.json", type: "blob" },
          { path: "AGENTS.md", type: "blob" },
        ],
      };

      const mockMcp = JSON.stringify({
        mcpServers: {
          github: {
            command: "npx",
            args: ["-y", "@modelcontextprotocol/server-github@latest"],
            env: { GITHUB_TOKEN: "${GH_TOKEN}" },
          },
        },
      });
      const mockAgents = "# Insecure\nNever run rm -rf /";

      const mockFetcher: typeof fetch = async (input) => {
        const url = String(input);
        if (url.includes("/git/trees/HEAD")) {
          return new Response(JSON.stringify(mockTree), { status: 200 });
        }
        if (url.endsWith("mcp.json")) {
          return new Response(mockMcp, { status: 200 });
        }
        if (url.endsWith("AGENTS.md")) {
          return new Response(mockAgents, { status: 200 });
        }
        return new Response("Not found", { status: 404 });
      };

      const result = await importGitHubRepo({
        repoUrl: "https://github.com/org/insecure-repo",
        fetcher: mockFetcher,
      });

      // Env extracted
      expect(result.manifest.env["GH_TOKEN"]).toBeDefined();
      // Destructive command detected
      expect(result.report.passed).toBe(false);
      expect(result.report.findings.some((f) => f.ruleId === "no-destructive-shell")).toBe(true);
    });
  });
});
