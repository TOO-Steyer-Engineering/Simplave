/**
 * Anzeige-Labels fuer Mail-Entity-Links.
 * Keys immer lowercase-UUID, damit RPC-/Select-Formate nicht auseinanderlaufen.
 */

export function entityLinkKey(entityType: string, entityId: string): string {
  return `${entityType}:${entityId.trim().toLowerCase()}`;
}

export function resolveEntityLinkDisplayLabel(input: {
  entityType: string;
  entityId: string;
  entityLabel?: string | null;
  labelByKey?: ReadonlyMap<string, string>;
}): string {
  const fromLink = input.entityLabel?.trim();
  if (fromLink) return fromLink;

  const fromMap = input.labelByKey?.get(entityLinkKey(input.entityType, input.entityId))?.trim();
  if (fromMap) return fromMap;

  // Fallback nur wenn kein Name aufloesbar — kurze ID-Hilfe, kein Ersatz fuer den Namen
  return input.entityId.slice(0, 8);
}
