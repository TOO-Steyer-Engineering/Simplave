/**
 * Upload von Seed-Dateien zur self-hosted storage-api (service_role).
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { readRuntimeDatabaseBlock } from "./runtime-config-database.mjs";

function readRuntimeConfig() {
  try {
    return JSON.parse(readFileSync(path.join(process.cwd(), "data", "runtime-config.json"), "utf8"));
  } catch {
    return null;
  }
}

export function resolveSeedStorageConfig() {
  const cfg = readRuntimeConfig();
  const db = readRuntimeDatabaseBlock(cfg);
  const serviceRoleKey = db?.serviceRoleKey?.trim() ?? process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? null;
  const port = cfg?.selfHostedStack?.storagePort ?? 5005;
  const storageUrl =
    process.env.STORAGE_URL?.trim() ||
    process.env.SEED_STORAGE_URL?.trim() ||
    `http://127.0.0.1:${port}`;

  if (!serviceRoleKey) {
    throw new Error("Kein serviceRoleKey für Storage-Upload (runtime-config oder SUPABASE_SERVICE_ROLE_KEY).");
  }

  return { storageUrl, serviceRoleKey };
}

export async function uploadSeedStorageObject(
  bucket,
  objectPath,
  content,
  contentType,
  { storageUrl, serviceRoleKey } = resolveSeedStorageConfig(),
) {
  const url = `${storageUrl.replace(/\/$/, "")}/object/${bucket}/${objectPath}`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${serviceRoleKey}`,
      "content-type": contentType || "application/octet-stream",
      "x-upsert": "true",
    },
    body: content instanceof Uint8Array ? content : new Uint8Array(content),
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Storage-Upload fehlgeschlagen (${response.status}): ${body.slice(0, 300)}`);
  }
}
