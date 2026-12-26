import { createHash } from "node:crypto";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Feste Namespace-UUID für deterministische source_id-Werte (Spalte ist uuid). */
const SOURCE_NAMESPACE = "a3e8c0d1-4b72-4f91-9e6a-7c2d5f1b8a90";

/**
 * `hr_core_notifications.source_id` ist uuid. Ein einzelner UUID-Teil bleibt
 * unverändert; zusammengesetzte Schlüssel werden zu UUID v5 gehasht.
 */
export function notificationSourceUuid(...parts: string[]): string {
  const cleaned = parts.map((p) => p.trim()).filter(Boolean);
  if (cleaned.length === 1 && UUID_RE.test(cleaned[0]!)) return cleaned[0]!;
  return uuidV5(cleaned.join("\0"), SOURCE_NAMESPACE);
}

function uuidV5(name: string, namespace: string): string {
  const ns = Buffer.from(namespace.replace(/-/g, ""), "hex");
  const hash = createHash("sha1").update(ns).update(name).digest();
  hash[6] = (hash[6]! & 0x0f) | 0x50;
  hash[8] = (hash[8]! & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function excludeActor(userIds: string[], actorUserId: string | null | undefined): string[] {
  const actor = actorUserId?.trim() || null;
  return [...new Set(userIds.filter((id) => id && id !== actor))];
}
