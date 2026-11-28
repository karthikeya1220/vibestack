import crypto from "node:crypto";
import path from "node:path";
import {
  lockfileSchema,
  type Lockfile,
  type LockfileEntry,
} from "@vibestack/schema";
import { readTextIfExists, serializeJson, writeText } from "./io";

export const LOCKFILE_NAME = "vibestack.lock";

/** Computes cryptographic SHA-256 digest prefixed with sha256: */
export function computeSha256(content: string): string {
  return "sha256:" + crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

/** Reads and schema-validates vibestack.lock if it exists */
export async function readLockfile(root: string): Promise<Lockfile | null> {
  const filePath = path.resolve(root, LOCKFILE_NAME);
  const text = await readTextIfExists(filePath);
  if (text === null) return null;
  try {
    return lockfileSchema.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Serializes and writes updated vibestack.lock */
export async function writeLockfile(root: string, lockfile: Lockfile): Promise<void> {
  const filePath = path.resolve(root, LOCKFILE_NAME);
  await writeText(filePath, serializeJson(lockfile));
}

/** Updates or inserts a file hash entry in the lockfile */
export function updateLockfileEntry(
  lockfile: Lockfile,
  envId: string,
  relativePath: string,
  entry: LockfileEntry,
): void {
  const envObj = lockfile.environments[envId] ?? { files: {} };
  envObj.files[relativePath] = entry;
  lockfile.environments[envId] = envObj;
}

/** Removes a file entry or bundle from the lockfile */
export function removeLockfileEntry(
  lockfile: Lockfile,
  envId: string,
  relativePath: string,
): void {
  const envObj = lockfile.environments[envId];
  if (envObj?.files[relativePath]) {
    delete envObj.files[relativePath];
  }
}
