import { environmentIdSchema, type EnvironmentId } from "@vibestack/schema";
import { CliError } from "../errors";
import type { EnvironmentAdapter } from "../environment";
import { antigravityAdapter } from "./antigravity";
import { claudeAdapter } from "./claude";
import { cursorAdapter } from "./cursor";
import { opencodeAdapter } from "./opencode";

/** Every adapter, keyed by environment id. */
export const adapters: Record<EnvironmentId, EnvironmentAdapter> = {
  opencode: opencodeAdapter,
  antigravity: antigravityAdapter,
  cursor: cursorAdapter,
  claude: claudeAdapter,
};

/** Resolves an adapter by user-supplied id, failing with a friendly message. */
export function getAdapter(id: string): EnvironmentAdapter {
  const parsed = environmentIdSchema.safeParse(id);
  if (!parsed.success) {
    const valid = Object.keys(adapters).join(", ");
    throw new CliError(`unknown environment "${id}" (expected one of: ${valid})`);
  }
  return adapters[parsed.data];
}
