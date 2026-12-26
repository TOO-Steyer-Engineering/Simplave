import { createHash } from "node:crypto";

/** DNS-Namespace (RFC 4122) — fest für UUID v5 der Datei-Suchdokumente. */
export const SEARCH_FILE_UUID_NAMESPACE = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";

export function searchFileEntityId(itemId: string): string {
  const ns = Buffer.from(SEARCH_FILE_UUID_NAMESPACE.replaceAll("-", ""), "hex");
  const hash = createHash("sha1").update(ns).update(`easyerp-search-file:${itemId}`, "utf8").digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const h = hash.subarray(0, 16).toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}
