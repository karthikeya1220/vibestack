import { copyFile, mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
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

/** Removes a file if it exists, returning true if removed. */
export async function removeFileIfExists(absolutePath: string): Promise<boolean> {
  try {
    await unlink(absolutePath);
    return true;
  } catch (error) {
    if (isEnoent(error)) return false;
    throw error;
  }
}

/** Copies an existing file to `<file>.bak` before it is modified. Returns the backup path. */
export async function backupFile(absolutePath: string): Promise<string> {
  const backupPath = `${absolutePath}.bak`;
  await copyFile(absolutePath, backupPath);
  return backupPath;
}

/** Recursively discovers all *.bak files within a root directory, ignoring node_modules and .git. */
export async function findBackupFiles(dir: string): Promise<string[]> {
  const results: string[] = [];
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const nested = await findBackupFiles(fullPath);
        results.push(...nested);
      } else if (entry.isFile() && entry.name.endsWith(".bak")) {
        results.push(fullPath);
      }
    }
  } catch (error) {
    if (!isEnoent(error)) throw error;
  }
  return results;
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
