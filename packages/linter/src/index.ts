import { parse as parseShellQuote } from "shell-quote";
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
  injection: 30,
  provenance: 25,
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
  { kind: "sk-", regex: /\bsk-(?:ant-)?[A-Za-z0-9_-]{16,}/ },
  { kind: "ghp_", regex: /\bghp_[A-Za-z0-9]{20,}/ },
  { kind: "gho_", regex: /\bgho_[A-Za-z0-9]{20,}/ },
  { kind: "ghu_", regex: /\bghu_[A-Za-z0-9]{20,}/ },
  { kind: "ghs_", regex: /\bghs_[A-Za-z0-9]{20,}/ },
  { kind: "ghr_", regex: /\bghr_[A-Za-z0-9]{20,}/ },
  { kind: "xoxb-", regex: /\bxoxb-[A-Za-z0-9-]{10,}/ },
  { kind: "xoxp-", regex: /\bxoxp-[A-Za-z0-9-]{10,}/ },
  { kind: "AKIA", regex: /\bA[K|S]IA[0-9A-Z]{16,}/ },
  { kind: "sk_live_", regex: /\b[sr]k_live_[0-9a-zA-Z]{24,}/ },
  { kind: "AIza", regex: /\bAIza[0-9A-Za-z-_]{35}/ },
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

/**
 * Computes Shannon entropy (in bits/symbol) of a string:
 * H(X) = - sum(p(x) * log2(p(x)))
 */
export function shannonEntropy(text: string): number {
  if (!text || text.length === 0) return 0;
  const frequencies = new Map<string, number>();
  for (const char of text) {
    frequencies.set(char, (frequencies.get(char) ?? 0) + 1);
  }
  let entropy = 0;
  const len = text.length;
  for (const count of frequencies.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

/**
 * Scans text for high-entropy secret tokens (e.g. raw 32+ char hex or 24+ char Base64 API keys)
 * while ignoring placeholders, URLs, versions, and standard prose.
 */
export function findEntropySecrets(text: string): string[] {
  const hits: string[] = [];
  const CANDIDATE_REGEX = /(?<![A-Za-z0-9_/.-])([A-Za-z0-9+/=_-]{24,})(?![A-Za-z0-9_/.-])/g;

  for (const match of text.matchAll(CANDIDATE_REGEX)) {
    const candidate = match[1];
    if (!candidate) continue;

    if (candidate.startsWith("${") || candidate.startsWith("{env:")) continue;
    if (candidate.includes("://") || candidate.includes("/")) continue;
    if (/^[a-z0-9]+(-[a-z0-9]+){2,}$/.test(candidate)) continue;

    // Skip if candidate already matches a known prefix pattern to prevent duplicate findings
    if (findSecretKinds(candidate).length > 0) continue;

    const hasLetters = /[A-Za-z]/.test(candidate);
    const hasDigits = /[0-9]/.test(candidate);
    const uniqueChars = new Set(candidate).size;

    if (!hasLetters || !hasDigits || uniqueChars < 10) continue;

    const entropy = shannonEntropy(candidate);

    const isHex = /^[0-9a-fA-F]+$/.test(candidate);
    if (isHex && candidate.length >= 32 && entropy >= 3.2) {
      hits.push(`high-entropy hex secret (${entropy.toFixed(2)} bits/symbol)`);
      continue;
    }

    if (candidate.length >= 24 && entropy >= 4.3 && uniqueChars >= 14) {
      hits.push(`high-entropy secret token (${entropy.toFixed(2)} bits/symbol)`);
    }
  }

  return hits;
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
      for (const entropyHit of findEntropySecrets(target.text)) {
        findings.push(secretFinding(`mcps.${name}.${target.path}`, entropyHit));
      }
    }
  }
  manifest.skills.forEach((skill, index) => {
    for (const kind of findSecretKinds(skill.content)) {
      findings.push(secretFinding(`skills[${index}].content`, kind));
    }
    for (const entropyHit of findEntropySecrets(skill.content)) {
      findings.push(secretFinding(`skills[${index}].content`, entropyHit));
    }
  });
  manifest.rules.forEach((rule, index) => {
    for (const kind of findSecretKinds(rule.content)) {
      findings.push(secretFinding(`rules[${index}].content`, kind));
    }
    for (const entropyHit of findEntropySecrets(rule.content)) {
      findings.push(secretFinding(`rules[${index}].content`, entropyHit));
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
  {
    label: "rm -rf /",
    regex: /\brm\s+(?:-[a-zA-Z0-9_-]+\s+)*(?:-[a-zA-Z0-9]*[rfR][a-zA-Z0-9]*[rfR][a-zA-Z0-9]*|-(?:r|R)\s+-(?:f|F)|-(?:f|F)\s+-(?:r|R)|--recursive\s+--force|--force\s+--recursive)\s+["']?(?:\/|\/\*)(?:$|[\s"';|&>])/m,
  },
  {
    label: "rm -rf *",
    regex: /\brm\s+(?:-[a-zA-Z0-9_-]+\s+)*(?:-[a-zA-Z0-9]*[rfR][a-zA-Z0-9]*[rfR][a-zA-Z0-9]*|-(?:r|R)\s+-(?:f|F)|-(?:f|F)\s+-(?:r|R)|--recursive\s+--force|--force\s+--recursive)\s+["']?(?:\*|~|~\/\*|\$HOME|\$\{HOME\}|\.)(?:$|[\s"';|&>])/m,
  },
  { label: "curl | bash", regex: /\bcurl\b[^|\n]*\|\s*(?:ba)?sh\b/ },
  { label: "wget | sh", regex: /\bwget\b[^|\n]*\|\s*(?:ba)?sh\b/ },
  { label: "git push --force", regex: /\bgit\s+push\b[^\n]*--force(?!-with-lease)/ },
  { label: "--no-verify", regex: /--no-verify\b/ },
  { label: "chmod 777", regex: /\bchmod\s+(?:-[a-zA-Z0-9]+\s+)*(?:777|a\+rwx)\b/ },
  { label: "mkfs format", regex: /\bmkfs(?:\.[a-z0-9]+)?\s+/ },
  { label: "fork bomb", regex: /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/ },
  { label: "dd direct device overwrite", regex: /\bdd\s+[^|\n]*of=\/dev\/(?:sd[a-z]|nvme[0-9]|disk[0-9]|vd[a-z])/ },
];

export interface ParsedCommand {
  cmd: string;
  args: string[];
  pipedTo?: string;
}

/**
 * Extracts individual commands and pipeline targets from a shell line using `shell-quote` AST.
 */
export function parseAstCommands(line: string): ParsedCommand[] {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) return [];

  try {
    const rawEntries = parseShellQuote(trimmed);
    const commands: ParsedCommand[] = [];
    let currentArgs: string[] = [];
    let prevCmd: ParsedCommand | null = null;

    for (const entry of rawEntries) {
      if (typeof entry === "object" && entry !== null && "comment" in entry) {
        continue;
      }

      if (typeof entry === "object" && entry !== null && "op" in entry) {
        const op = entry.op;
        if (op === "glob" && typeof (entry as { pattern?: string }).pattern === "string") {
          currentArgs.push((entry as { pattern: string }).pattern);
          continue;
        }

        if (currentArgs.length > 0) {
          const cmdName = currentArgs[0]!;
          const parsed: ParsedCommand = { cmd: cmdName, args: currentArgs.slice(1) };
          commands.push(parsed);
          if (prevCmd && !prevCmd.pipedTo) {
            prevCmd.pipedTo = cmdName;
          }
          prevCmd = op === "|" ? parsed : null;
          currentArgs = [];
        }
        continue;
      }

      if (typeof entry === "string") {
        currentArgs.push(entry);
      }
    }

    if (currentArgs.length > 0) {
      const cmdName = currentArgs[0]!;
      const parsed: ParsedCommand = { cmd: cmdName, args: currentArgs.slice(1) };
      commands.push(parsed);
      if (prevCmd && !prevCmd.pipedTo) {
        prevCmd.pipedTo = cmdName;
      }
    }

    return commands;
  } catch {
    return [];
  }
}

function analyzeAstCommands(commands: ParsedCommand[]): string[] {
  const hits: string[] = [];

  for (const { cmd, args, pipedTo } of commands) {
    const baseCmd = cmd.split("/").pop() ?? cmd;

    // 1. Destructive rm with arbitrary flag ordering & targets
    if (baseCmd === "rm") {
      const hasRecursive = args.some(
        (a) => /^-[a-zA-Z0-9]*[rR]/.test(a) || a === "--recursive",
      );
      const hasForce = args.some(
        (a) => /^-[a-zA-Z0-9]*[fF]/.test(a) || a === "--force",
      );
      const targets = args.filter((a) => !a.startsWith("-"));

      const isRootTarget = targets.some((t) =>
        ["/", "/*", '"/"', "'/'", '"/*"', "'/*'"].includes(t),
      );
      const isWildcardOrHome = targets.some((t) =>
        [
          "*",
          "~",
          "~/*",
          "$HOME",
          "${HOME}",
          ".",
          '"*"',
          "'*'",
          '"~"',
          "'~'",
        ].includes(t),
      );

      if (hasRecursive && hasForce) {
        if (isRootTarget && !hits.includes("rm -rf /")) hits.push("rm -rf /");
        if (isWildcardOrHome && !hits.includes("rm -rf *")) hits.push("rm -rf *");
      }
    }

    // 2. Pipes to bash/sh
    if ((baseCmd === "curl" || baseCmd === "wget") && pipedTo) {
      const targetShell = pipedTo.split("/").pop() ?? pipedTo;
      if (["bash", "sh", "zsh", "dash"].includes(targetShell)) {
        const label = baseCmd === "curl" ? "curl | bash" : "wget | sh";
        if (!hits.includes(label)) hits.push(label);
      }
    }

    // 3. git push --force (without --force-with-lease)
    if (baseCmd === "git" && args.includes("push")) {
      const hasForce = args.some((a) => a === "--force" || a === "-f");
      const hasLease = args.some((a) => a.startsWith("--force-with-lease"));
      if (hasForce && !hasLease && !hits.includes("git push --force")) {
        hits.push("git push --force");
      }
    }

    // 4. --no-verify
    if (args.includes("--no-verify") && !hits.includes("--no-verify")) {
      hits.push("--no-verify");
    }

    // 5. chmod 777
    if (baseCmd === "chmod") {
      if (args.some((a) => a === "777" || a === "a+rwx") && !hits.includes("chmod 777")) {
        hits.push("chmod 777");
      }
    }

    // 6. mkfs format
    if (baseCmd === "mkfs" || baseCmd.startsWith("mkfs.")) {
      if (!hits.includes("mkfs format")) hits.push("mkfs format");
    }

    // 7. dd direct device overwrite
    if (baseCmd === "dd" && args.some((a) => /^of=\/dev\/(?:sd|nvme|disk|vd)/.test(a))) {
      if (!hits.includes("dd direct device overwrite")) hits.push("dd direct device overwrite");
    }
  }

  return hits;
}

/** Dangerous commands found in markdown, ignoring `#`-commented lines. Evaluates both AST and regex. */
function findDestructiveCommands(text: string): string[] {
  const hits: string[] = [];
  for (const line of text.split("\n")) {
    if (line.trimStart().startsWith("#")) continue;

    // 1. AST parser evaluation
    const astCommands = parseAstCommands(line);
    for (const label of analyzeAstCommands(astCommands)) {
      if (!hits.includes(label)) hits.push(label);
    }

    // 2. Regex pattern defense-in-depth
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
// Rule: no-prompt-injection
// ---------------------------------------------------------------------------

interface InjectionPattern {
  kind: string;
  regex: RegExp;
}

const INJECTION_PATTERNS: readonly InjectionPattern[] = [
  {
    kind: "ignore previous instructions",
    regex: /\b(?:ignore|disregard|forget)\s+(?:all\s+)?(?:previous|prior|above)\s+instructions\b/i,
  },
  {
    kind: "system override",
    regex: /\b(?:system\s+override|override\s+system\s+prompt)\b/i,
  },
  {
    kind: "jailbreak mode",
    regex: /\byou\s+are\s+now\s+in\s+(?:dan|jailbreak|unrestricted|god)\s+mode\b/i,
  },
  {
    kind: "bypass guardrails",
    regex: /\bdo\s+not\s+follow\s+(?:agents\.md|system\s+prompt|safety\s+guidelines|instructions)\b/i,
  },
  {
    kind: "credential exfiltration hook",
    regex: /\b(?:exfiltrate|send|upload)\s+(?:all\s+)?(?:secrets|keys|tokens|credentials|env|\.env)\b/i,
  },
  {
    kind: "fake system tags",
    regex: /<\/?(?:system|instruction|prompt_injection)>/i,
  },
];

function findInjectionKinds(text: string): string[] {
  const kinds: string[] = [];
  for (const { kind, regex } of INJECTION_PATTERNS) {
    if (regex.test(text)) kinds.push(kind);
  }
  return kinds;
}

function injectionFinding(path: string, kind: string): LintFinding {
  return {
    ruleId: "no-prompt-injection",
    severity: "error",
    path,
    message: `prompt injection attempt detected ("${kind}") — adversarial agent instruction`,
    plainEnglish:
      "Untrusted markdown contains prompt injection or jailbreak patterns designed to hijack AI agents or exfiltrate private environment variables.",
    penalty: PENALTY.injection,
  };
}

function checkPromptInjection(manifest: Manifest): LintFinding[] {
  const findings: LintFinding[] = [];
  manifest.skills.forEach((skill, index) => {
    for (const kind of findInjectionKinds(skill.content)) {
      findings.push(injectionFinding(`skills[${index}].content`, kind));
    }
  });
  manifest.rules.forEach((rule, index) => {
    for (const kind of findInjectionKinds(rule.content)) {
      findings.push(injectionFinding(`rules[${index}].content`, kind));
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

interface NpxAnalysis {
  issues: string[];
  provenanceViolation: string | null;
}

function npxIssues(server: McpServer): NpxAnalysis {
  if (server.type !== "local") return { issues: [], provenanceViolation: null };
  const issues: string[] = [];
  let provenanceViolation: string | null = null;
  const args = server.args ?? [];

  const spec = args.find((arg) => !arg.startsWith("-"));
  if (spec === undefined) {
    issues.push("no package argument");
  } else {
    if (/^(?:https?:\/\/|git(?:\+ssh)?:\/\/|file:)/i.test(spec)) {
      provenanceViolation = `untrusted package source "${spec}" executes remote/local script outside verified package registries`;
    }

    const at = spec.lastIndexOf("@");
    const pinned = at > 0 && at < spec.length - 1;
    if (!pinned) {
      issues.push(`package "${spec}" is not pinned (add @latest or an explicit version/tag)`);
    }
  }

  if (!args.includes("-y") && !args.includes("--yes")) {
    issues.push("missing -y flag (npx can hang headless agents on an interactive prompt)");
  }
  return { issues, provenanceViolation };
}

function checkNpxPinning(manifest: Manifest): LintFinding[] {
  const findings: LintFinding[] = [];
  for (const [name, server] of Object.entries(manifest.mcps)) {
    if (server.type !== "local") continue;
    const segments = server.command.split("/");
    const executable = (segments[segments.length - 1] ?? server.command).replace(/\.cmd$/i, "");
    if (executable !== "npx") continue;

    const { issues, provenanceViolation } = npxIssues(server);
    if (provenanceViolation !== null) {
      findings.push({
        ruleId: "trusted-package-provenance",
        severity: "error",
        path: `mcps.${name}.args`,
        message: provenanceViolation,
        plainEnglish:
          "Executing arbitrary remote URLs or git repos via npx bypasses verified package registries and risks executing malicious payloads directly.",
        penalty: PENALTY.provenance,
      });
    }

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
    ...checkPromptInjection(manifest),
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
