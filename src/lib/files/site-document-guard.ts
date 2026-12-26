/**
 * Kaufmännische Projektordner und -dateien, die auf der Baustelle nichts zu suchen haben.
 *
 * Der Vergleich hängt am Ordner- oder Dateinamen, nicht an einer festen Vorlage:
 * „Angebote 2026“ und „Rechnung-12.pdf“ fallen genauso wie „Angebote“.
 */

const SENSITIVE_NAME_STEMS = [
  "angebot",
  "rechnung",
  "vertrag",
  "nachtrag",
  "mahnung",
  "gutschrift",
  "kalkulation",
  "lohn",
  "gehalt",
  "bestellung",
  "personal",
  "mail",
] as const;

function foldDocumentName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("de")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function isSensitiveSiteDocumentName(name: string): boolean {
  const head = foldDocumentName(name).split(" ")[0] ?? "";
  if (head === "") return false;
  return SENSITIVE_NAME_STEMS.some((stem) => head === stem || head.startsWith(stem));
}

export function pathContainsSensitiveSiteDocument(path: string): boolean {
  return path
    .split("/")
    .filter((segment) => segment !== "")
    .some((segment) => isSensitiveSiteDocumentName(segment));
}

export function hideSensitiveSiteDocuments<T extends { name: string }>(entries: T[]): T[] {
  return entries.filter((entry) => !isSensitiveSiteDocumentName(entry.name));
}
