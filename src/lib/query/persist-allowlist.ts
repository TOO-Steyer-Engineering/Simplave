import type { Query } from "@tanstack/react-query";

/**
 * Persist-Allowlist: leichte Metadaten / Listen-Snippets.
 * Nie: Detail-Bodies (Mail message, Note note), Finance-Beträge bleiben Session-only.
 */
const PERSISTABLE_BY_DOMAIN: Record<string, ReadonlySet<string>> = {
  mail: new Set(["accounts", "folders", "tags"]),
  projects: new Set(["list", "recent", "favorites", "members"]),
  tasks: new Set(["list", "assignees", "linkOptions"]),
  // notes.list kann ydoc_state enthalten → nicht persistieren; nur Ordner-Metadaten
  notes: new Set(["folders"]),
  // finance + hr: bewusst kein Persist (sensible Betriebsdaten) — nur Session-Cache
};

export function isPersistableQuery(query: Pick<Query, "queryKey">): boolean {
  const key = query.queryKey;
  if (!Array.isArray(key) || key.length < 3) return false;
  const domain = key[0];
  const segment = key[2];
  if (typeof domain !== "string" || typeof segment !== "string") return false;

  // Singular-Details mit Bodies
  if (segment === "message" || segment === "note" || segment === "detail") return false;

  const allowed = PERSISTABLE_BY_DOMAIN[domain];
  if (!allowed) return false;
  return allowed.has(segment);
}

export function buildQueryPersistStorageKey(userId: string, tenantId: string): string {
  return `easyerp.react-query.v1:${userId}:${tenantId}`;
}
