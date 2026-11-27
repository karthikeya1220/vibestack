export type JsonObject = Record<string, unknown>;

export interface DeepMergeOptions {
  /**
   * Dot-paths of record fields whose entries replace wholesale instead of
   * deep-merging, e.g. `["mcp.servers"]` (OpenCode) or `["mcpServers"]`
   * (Antigravity, Cursor).
   *
   * This lets a managed server switch transport (remote → local) without
   * leaving stale keys like `url` behind, while unrelated user servers and
   * top-level config keys are still preserved.
   */
  replaceEntryPaths?: readonly string[];
}

export function isPlainObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Recursively merges `patch` onto `base`.
 *
 * - Plain objects merge key-by-key, preserving the base object's key order.
 * - Arrays and scalars are replaced wholesale by the patch value.
 * - Keys absent from the patch are never touched.
 * - Entries under `options.replaceEntryPaths` are replaced wholesale.
 */
export function deepMerge(
  base: JsonObject,
  patch: JsonObject,
  options: DeepMergeOptions = {},
): JsonObject {
  return mergeNode(base, patch, options, "");
}

function mergeNode(
  base: JsonObject,
  patch: JsonObject,
  options: DeepMergeOptions,
  currentPath: string,
): JsonObject {
  if (options.replaceEntryPaths?.includes(currentPath) === true) {
    return { ...base, ...patch };
  }

  const result: JsonObject = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    const current = result[key];
    const childPath = currentPath === "" ? key : `${currentPath}.${key}`;
    result[key] =
      isPlainObject(current) && isPlainObject(value)
        ? mergeNode(current, value, options, childPath)
        : value;
  }
  return result;
}

/** Structural equality via JSON serialization (key order is stable because `deepMerge` preserves base order). */
export function jsonEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
