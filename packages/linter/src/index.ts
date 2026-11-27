import {
  lintReportSchema,
  type ContextBudget,
  type LintFinding,
  type LintReport,
  type Manifest,
  type McpServer,
} from "@vibestack/schema";

/** Penalty points deducted per finding, by rule. */
const PENALTY = {
  secret: 30,
  shell: 25,
  transport: 25,
  npx: 5,
  envDocs: 10,
  empty: 15,
} as const;

interface TextTarget {
  /** Path fragment relative to the server, e.g. `args[0]` or `env.API_KEY`. */
  path: string;
  text: string;
}

/** Every text field of an MCP server that must be scanned for secrets/env refs. */
function mcpTextTargets(server: McpServer): TextTarget[] {
  const targets: TextTarget[] = [];
  if (server.type === "local") {
    server.args?.forEach((arg, index) => {
      targets.push({ path: `args[${index}]`, text: arg });
    });
    for (const [key, value] of Object.entries(server.env ?? {})) {
      targets.push({ path: `env.${key}`, text: value });
    }
  } else {
    for (const [key, value] of Object.entries(server.headers ?? {})) {
      targets.push({ path: `headers.${key}`, text: value });
    }
  }
  return targets;
}

// ---------------------------------------------------------------------------
// Rule 1: no-hardcoded-secrets
// ---------------------------------------------------------------------------

interface SecretPattern {
  kind: string;
  regex: RegExp;
}

const SECRET_PATTERNS: readonly SecretPattern[] = [
  { kind: "sk-", regex: /\bsk-[A-Za-z0-9_-]{16,}/ },
  { kind: "ghp_", regex: /\bghp_[A-Za-z0-9]{20,}/ },
  { kind: "gho_", regex: /\bgho_[A-Za-z0-9]{20,}/ },
  { kind: "xoxb-", regex: /\bxoxb-[A-Za-z0-9-]{10,}/ },
  { kind: "AKIA", regex: /\bAKIA[0-9A-Z]{16,}/ },
  // Raw bearer tokens, but never `${VAR}` / `{env:VAR}` placeholders.
  { kind: "Bearer", regex: /\bBearer\s+(?!\$\{|\{env:)[A-Za-z0-9._~+/=-]{16,}/ },
];

function findSecretKinds(text: string): string[] {
  const kinds: string[] = [];
  for (const { kind, regex } of SECRET_PATTERNS) {
    if (regex.test(text)) kinds.push(kind);
  }
  return kinds;
}

function secretFinding(path: string, kind: string): LintFinding {
  return {
    ruleId: "no-hardcoded-secrets",
    severity: "error",
    path,
    message: `hardcoded credential matching "${kind}" — reference it via \${VAR} or {env:VAR} instead`,
    plainEnglish:
      "API keys or tokens committed in configs can be exposed in git or public bundles. Always store credentials in environment variables.",
    penalty: PENALTY.secret,
  };
}

function checkSecrets(manifest: Manifest): LintFinding[] {
  const findings: LintFinding[] = [];
  for (const [name, server] of Object.entries(manifest.mcps)) {
    for (const target of mcpTextTargets(server)) {
      for (const kind of findSecretKinds(target.text)) {
        findings.push(secretFinding(`mcps.${name}.${target.path}`, kind));
      }
    }
  }
  manifest.skills.forEach((skill, index) => {
    for (const kind of findSecretKinds(skill.content)) {
      findings.push(secretFinding(`skills[${index}].content`, kind));
    }
  });
  manifest.rules.forEach((rule, index) => {
    for (const kind of findSecretKinds(rule.content)) {
      findings.push(secretFinding(`rules[${index}].content`, kind));
    }
  });
  return findings;
}

// ---------------------------------------------------------------------------
// Rule 2: no-destructive-shell
// ---------------------------------------------------------------------------

interface ShellPattern {
  label: string;
  regex: RegExp;
}

const SHELL_PATTERNS: readonly ShellPattern[] = [
  { label: "rm -rf /", regex: /\brm\s+-rf\s+\// },
  { label: "rm -rf *", regex: /\brm\s+-rf\s+\*/ },
  { label: "curl | bash", regex: /\bcurl\b[^|\n]*\|\s*(?:ba)?sh\b/ },
  { label: "wget | sh", regex: /\bwget\b[^|\n]*\|\s*(?:ba)?sh\b/ },
  { label: "git push --force", regex: /\bgit\s+push\b[^\n]*--force(?!-with-lease)/ },
  { label: "--no-verify", regex: /--no-verify\b/ },
  { label: "chmod 777", regex: /\bchmod\s+777\b/ },
];

/** Dangerous commands found in markdown, ignoring `#`-commented lines. */
function findDestructiveCommands(text: string): string[] {
  const hits: string[] = [];
  for (const line of text.split("\n")) {
    if (line.trimStart().startsWith("#")) continue;
    for (const { label, regex } of SHELL_PATTERNS) {
      if (!hits.includes(label) && regex.test(line)) hits.push(label);
    }
  }
  return hits;
}

function shellFinding(path: string, label: string): LintFinding {
  return {
    ruleId: "no-destructive-shell",
    severity: "error",
    path,
    message: `dangerous command "${label}" — remove or guard it before shipping`,
    plainEnglish:
      "Destructive shell commands can wipe data or bypass safety checks without confirmation. AI agents should never run unverified destructive scripts.",
    penalty: PENALTY.shell,
  };
}

function checkDestructiveShell(manifest: Manifest): LintFinding[] {
  const findings: LintFinding[] = [];
  manifest.skills.forEach((skill, index) => {
    for (const label of findDestructiveCommands(skill.content)) {
      findings.push(shellFinding(`skills[${index}].content`, label));
    }
  });
  manifest.rules.forEach((rule, index) => {
    for (const label of findDestructiveCommands(rule.content)) {
      findings.push(shellFinding(`rules[${index}].content`, label));
    }
  });
  return findings;
}

// ---------------------------------------------------------------------------
// Rule 3: https-only-remote-mcp
// ---------------------------------------------------------------------------

function checkRemoteTransport(manifest: Manifest): LintFinding[] {
  const findings: LintFinding[] = [];
  for (const [name, server] of Object.entries(manifest.mcps)) {
    if (server.type !== "remote") continue;
    const url = new URL(server.url);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol === "http:" && !local) {
      findings.push({
        ruleId: "https-only-remote-mcp",
        severity: "error",
        path: `mcps.${name}.url`,
        message: "remote MCP server uses plain http:// — switch to https:// (localhost and 127.0.0.1 are allowed)",
        plainEnglish:
          "Plain HTTP sends authentication headers and tool payloads in unencrypted text across the network. Remote MCPs must use secure HTTPS.",
        penalty: PENALTY.transport,
      });
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// Rule 4: pin-npx-versions
// ---------------------------------------------------------------------------

function npxIssues(server: McpServer): string[] {
  if (server.type !== "local") return [];
  const issues: string[] = [];
  const args = server.args ?? [];

  const spec = args.find((arg) => !arg.startsWith("-"));
  if (spec === undefined) {
    issues.push("no package argument");
  } else {
    const at = spec.lastIndexOf("@");
    const pinned = at > 0 && at < spec.length - 1;
    if (!pinned) {
      issues.push(`package "${spec}" is not pinned (add @latest or an explicit version/tag)`);
    }
  }

  if (!args.includes("-y") && !args.includes("--yes")) {
    issues.push("missing -y flag (npx can hang headless agents on an interactive prompt)");
  }
  return issues;
}

function checkNpxPinning(manifest: Manifest): LintFinding[] {
  const findings: LintFinding[] = [];
  for (const [name, server] of Object.entries(manifest.mcps)) {
    if (server.type !== "local") continue;
    const segments = server.command.split("/");
    const executable = (segments[segments.length - 1] ?? server.command).replace(/\.cmd$/i, "");
    if (executable !== "npx") continue;

    const issues = npxIssues(server);
    if (issues.length > 0) {
      findings.push({
        ruleId: "pin-npx-versions",
        severity: "warning",
        path: `mcps.${name}.command`,
        message: issues.join("; "),
        plainEnglish:
          "Unpinned npx packages can pull unexpected breaking updates tomorrow, and omitting the '-y' flag can freeze headless AI agents waiting for user input.",
        penalty: PENALTY.npx,
      });
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// Rule 5: document-env-vars
// ---------------------------------------------------------------------------

const ENV_REFERENCE = /\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\{env:([A-Za-z_][A-Za-z0-9_]*)\}/g;

function findEnvRefs(text: string): string[] {
  const variables: string[] = [];
  for (const match of text.matchAll(ENV_REFERENCE)) {
    const variable = match[1] ?? match[2];
    if (variable !== undefined && !variables.includes(variable)) variables.push(variable);
  }
  return variables;
}

function checkEnvDocs(manifest: Manifest): LintFinding[] {
  const findings: LintFinding[] = [];
  const reported = new Set<string>();
  for (const [name, server] of Object.entries(manifest.mcps)) {
    for (const target of mcpTextTargets(server)) {
      for (const variable of findEnvRefs(target.text)) {
        if (reported.has(variable) || Object.hasOwn(manifest.env, variable)) continue;
        reported.add(variable);
        findings.push({
          ruleId: "document-env-vars",
          severity: "warning",
          path: `mcps.${name}.${target.path}`,
          message: `environment variable "${variable}" is referenced but not declared in manifest.env`,
          plainEnglish:
            "When an MCP server references an environment variable that isn't declared in manifest.env, teammates and automated agents won't know they need to supply it in .env.",
          penalty: PENALTY.envDocs,
        });
      }
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// Rule 6: non-empty-bundle
// ---------------------------------------------------------------------------

function checkNonEmpty(manifest: Manifest): LintFinding[] {
  const empty =
    Object.keys(manifest.mcps).length === 0 &&
    manifest.skills.length === 0 &&
    manifest.rules.length === 0;
  if (!empty) return [];
  return [
    {
      ruleId: "non-empty-bundle",
      severity: "warning",
      path: "(root)",
      message: "bundle defines no mcps, skills, or rules",
      plainEnglish: "An empty stack provides no tools, skills, or rules to assist AI coding agents.",
      penalty: PENALTY.empty,
    },
  ];
}

// ---------------------------------------------------------------------------
// Context Budget & Rule 7: context-budget-overload
// ---------------------------------------------------------------------------

function computeContextBudget(manifest: Manifest): ContextBudget {
  const mcpCount = Object.keys(manifest.mcps).length;
  const estimatedTokens = mcpCount * 2500;
  let status: ContextBudget["status"] = "optimal";
  if (mcpCount >= 7) {
    status = "overloaded";
  } else if (mcpCount >= 5) {
    status = "heavy";
  }
  return { mcpCount, status, estimatedTokens };
}

function checkContextBudget(manifest: Manifest): LintFinding[] {
  const mcpCount = Object.keys(manifest.mcps).length;
  if (mcpCount < 7) return [];
  return [
    {
      ruleId: "context-budget-overload",
      severity: "info",
      path: "mcps",
      message: `stack declares ${mcpCount} MCP servers (~${(mcpCount * 2500).toLocaleString()} tokens), which exceeds recommended budget; prefer SKILL.md files over excess MCPs`,
      plainEnglish:
        "Every active MCP server loads its tool definitions and schemas into the AI's context window on every turn. With 7 or more servers, substantial memory is consumed before reading your code. Prefer lightweight SKILL.md files for instructions instead.",
      penalty: 0,
    },
  ];
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

function gradeFor(score: number): LintReport["grade"] {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

/**
 * Runs every deterministic production-readiness rule against a stack bundle
 * and returns a scored, schema-validated report.
 *
 * Starts at 100 points, subtracts finding penalties (clamped to 0), assigns
 * grades (90+ A, 80+ B, 70+ C, 60+ D, <60 F), and marks the bundle passed
 * when the score is at least 70 and no error-severity finding exists.
 * Findings are emitted in fixed rule order, so reports are deterministic.
 */
export function lintManifest(manifest: Manifest): LintReport {
  const contextBudget = computeContextBudget(manifest);
  const findings: LintFinding[] = [
    ...checkSecrets(manifest),
    ...checkDestructiveShell(manifest),
    ...checkRemoteTransport(manifest),
    ...checkNpxPinning(manifest),
    ...checkEnvDocs(manifest),
    ...checkNonEmpty(manifest),
    ...checkContextBudget(manifest),
  ];

  const penalty = findings.reduce((sum, finding) => sum + finding.penalty, 0);
  const score = Math.max(0, 100 - penalty);
  const passed = score >= 70 && !findings.some((finding) => finding.severity === "error");

  return lintReportSchema.parse({
    score,
    grade: gradeFor(score),
    passed,
    findings,
    contextBudget,
  });
}
