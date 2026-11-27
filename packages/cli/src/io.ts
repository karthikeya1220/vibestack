import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { CliError } from "./errors";
import { isPlainObject, type JsonObject } from "./merge";

/** Reads a UTF-8 file, returning `null` when it does not exist. */
export async function readTextIfExists(absolutePath: string): Promise<string | null> {
  try {
    return await readFile(absolutePath, "utf8");
  } catch (error) {
    if (isEnoent(error)) return null;
    throw error;
  }
}

/** Writes a UTF-8 file, creating parent directories as needed. */
export async function writeText(absolutePath: string, content: string): Promise<void> {
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, content, "utf8");
}

/** Copies an existing file to `<file>.bak` before it is modified. Returns the backup path. */
export async function backupFile(absolutePath: string): Promise<string> {
  const backupPath = `${absolutePath}.bak`;
  await copyFile(absolutePath, backupPath);
  return backupPath;
}

/** Parses JSON text, failing with a user-facing error when it is not a JSON object. */
export function parseJsonObject(text: string, displayPath: string): JsonObject {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new CliError(`${displayPath} is not valid JSON`);
  }
  if (!isPlainObject(value)) {
    throw new CliError(`${displayPath} must contain a JSON object`);
  }
  return value;
}

export function serializeJson(value: JsonObject): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function isEnoent(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as NodeJS.ErrnoException).code === "ENOENT"
  );
}
