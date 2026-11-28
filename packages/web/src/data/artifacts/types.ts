import {
  type ManifestSkill,
  type ManifestRule,
  type McpServer,
  type ManifestPrompt,
} from "@vibestack/schema";

export type ArtifactDomainCategory =
  | "Frontend & UI"
  | "Databases & Storage"
  | "Cloud & Deployment"
  | "Auth & Security"
  | "Payments & Billing"
  | "AI & Agents"
  | "Testing & QA"
  | "DevOps & Observability"
  | "Search & Scraping"
  | "Product & Analytics";

export interface BeforeAfterSnippet {
  bad: string;
  good: string;
  explanation?: string;
}

export interface CatalogItemMetadata {
  id: string;
  name: string;
  description: string;
  category: "mcp" | "skill" | "rule";
  domainCategory: ArtifactDomainCategory;
  tags: string[];
  tokenWeight?: string;
  prevents?: string;
  bestFor?: string;
  beforeAfterDiff?: BeforeAfterSnippet;
}

export interface CatalogMcpItem extends CatalogItemMetadata {
  category: "mcp";
  server: McpServer;
  envVars: Record<string, string>;
  envHints?: Record<string, string>;
}

export interface CatalogSkillItem extends CatalogItemMetadata {
  category: "skill";
  skill: ManifestSkill;
}

export interface CatalogRuleItem extends CatalogItemMetadata {
  category: "rule";
  rule: ManifestRule;
}

export type CatalogItem = CatalogMcpItem | CatalogSkillItem | CatalogRuleItem;

export interface Preset {
  id: string;
  name: string;
  description: string;
  slug: string;
  version: string;
  domainCategory: ArtifactDomainCategory;
  mcps: string[]; // catalog IDs
  skills: string[]; // catalog IDs
  rules: string[]; // catalog IDs
  prompts: ManifestPrompt[];
  envHints?: Record<string, string>;
}
