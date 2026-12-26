/**
 * DHFTRU: Runtime-Nutzung der Hub-Filter/Taxonomy-Foundation — nur belastbar aus DB ableitbare Regeln.
 *
 * - Freitext: `title` (ilike)
 * - „Kategorie“: `primary_entity_type` (eq)
 * - Datumsbereich: `created_at` mit Strategie `hub_list_created_at` (exkl. andere Zeitachsen ohne Query-Erweiterung)
 *
 * Keine Viewer-/Preview-/Download-Logik, keine Attachment-URLs, keine Unterkategorien ohne DB-Feld.
 *
 * @see docs/audit/DOCUMENTS_HUB_FILTER_AND_TAXONOMY_RUNTIME_USE_REPORT.md
 */

import {
  DOCUMENTS_HUB_PRIMARY_ENTITY_TYPES,
  type DocumentsHubDateStrategy,
  type DocumentsHubPrimaryEntityType,
} from "./documents-hub-visibility-filter-taxonomy-foundation";

/** URL-Parameter (GET), stabil für Bookmarking. */
export const DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS = {
  queryText: "q",
  primaryEntityType: "pet",
  dateFrom: "date_from",
  dateTo: "date_to",
} as const;

const MAX_QUERY_TEXT_LEN = 200;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function firstString(sp: Record<string, string | string[] | undefined>, key: string): string | undefined {
  const v = sp[key];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && typeof v[0] === "string") return v[0];
  return undefined;
}

function isAllowedPrimaryEntityType(v: string): v is DocumentsHubPrimaryEntityType {
  return (DOCUMENTS_HUB_PRIMARY_ENTITY_TYPES as readonly string[]).includes(v);
}

/**
 * Normalisiert Freitext für Titel-Suche; `null` = kein Filter.
 */
export function parseDocumentsHubQueryText(raw: string | undefined): string | null {
  if (raw == null) return null;
  let t = raw.trim();
  if (!t) return null;
  // ILIKE-Metazeichen aus Nutzereingabe entfernen (keine Wildcard-Suche in diesem Block).
  t = t.replace(/[%_]/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return null;
  return t.length > MAX_QUERY_TEXT_LEN ? t.slice(0, MAX_QUERY_TEXT_LEN) : t;
}

/**
 * Validiert `primary_entity_type`-Filter; leerer String = kein Filter.
 */
export function parseDocumentsHubPrimaryEntityFilter(raw: string | undefined): DocumentsHubPrimaryEntityType | null {
  if (raw == null || raw.trim() === "") return null;
  const v = raw.trim();
  return isAllowedPrimaryEntityType(v) ? v : null;
}

function parseIsoDayUTC(raw: string | undefined): string | null {
  if (raw == null) return null;
  const s = raw.trim();
  if (!DAY_RE.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return s;
}

/** Untergrenze inklusiv für `created_at` (Start des UTC-Tages). */
export function hubCreatedAtRangeLowerBoundIso(day: string): string {
  return `${day}T00:00:00.000Z`;
}

/** Obergrenze inklusiv für `created_at` (Ende des UTC-Tages). */
export function hubCreatedAtRangeUpperBoundIso(day: string): string {
  return `${day}T23:59:59.999Z`;
}

export type ParsedDocumentsHubListFilters = {
  queryText: string | null;
  primaryEntityType: DocumentsHubPrimaryEntityType | null;
  dateFromDay: string | null;
  dateToDay: string | null;
  /** Fest auf Hub-Liste gemäß Foundation: nur `created_at`. */
  dateStrategy: DocumentsHubDateStrategy;
};

/**
 * Liest erlaubte Hub-Listenfilter aus Next-`searchParams`.
 * Ungültige `pet`- oder Datums-Werte werden ignoriert (kein Filter), nicht als Fehler exponiert.
 */
export function parseDocumentsHubListFiltersFromSearchParams(
  sp: Record<string, string | string[] | undefined>
): ParsedDocumentsHubListFilters {
  const q = parseDocumentsHubQueryText(firstString(sp, DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS.queryText));
  const petRaw = firstString(sp, DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS.primaryEntityType);
  const pet = parseDocumentsHubPrimaryEntityFilter(petRaw);
  const dateFrom = parseIsoDayUTC(firstString(sp, DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS.dateFrom));
  const dateTo = parseIsoDayUTC(firstString(sp, DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS.dateTo));

  return {
    queryText: q,
    primaryEntityType: pet,
    dateFromDay: dateFrom,
    dateToDay: dateTo,
    dateStrategy: "hub_list_created_at",
  };
}
