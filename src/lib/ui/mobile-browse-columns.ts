/**
 * Index-Regeln für Mobile-Browse-Karten — keine modulspezifische Spalten-API.
 * Titel: erste texttragende Zelle unter Index 0 oder 1, keine technischen IDs.
 * Meta: die nächsten zwei nicht-leeren Zellen danach.
 */

export const MOBILE_BROWSE_TITLE_CANDIDATE_INDEXES = [0, 1] as const;

/** Anzahl Meta-Felder auf der Mobile-Karte. */
export const MOBILE_BROWSE_META_COUNT = 2;

export type MobileBrowseCellText = {
  text: string;
};

/** Leere Zellen und das Tabellen-Platzhalter-Gedankenstrich. */
export function isEmptyBrowseTitleText(text: string): boolean {
  const value = text.trim();
  return !value || value === "—";
}

/** UUID, LD-XXXXXXXX und ähnliche technische Schlüssel — kein Kartentitel. */
export function isTechnicalBrowseIdText(text: string): boolean {
  const value = text.trim();
  if (isEmptyBrowseTitleText(value)) return false;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    return true;
  }
  if (/^[0-9a-f]{8}$/i.test(value)) return true;
  if (/^[A-Z]{2,4}-[A-Z0-9]{6,}$/i.test(value)) return true;
  return false;
}

/** Index der Titelzelle, oder -1 wenn keine texttragende Zelle unter 0/1. */
export function pickMobileBrowseTitleIndex(cells: MobileBrowseCellText[]): number {
  for (const index of MOBILE_BROWSE_TITLE_CANDIDATE_INDEXES) {
    const text = cells[index]?.text.trim() ?? "";
    if (isEmptyBrowseTitleText(text) || isTechnicalBrowseIdText(text)) continue;
    return index;
  }
  for (let i = 0; i < cells.length; i++) {
    const text = cells[i]?.text.trim() ?? "";
    if (isEmptyBrowseTitleText(text) || isTechnicalBrowseIdText(text)) continue;
    return i;
  }
  return -1;
}

/**
 * Indizes der Meta-Zellen: die nächsten `MOBILE_BROWSE_META_COUNT` nicht-leeren
 * Zellen nach dem Titel (nicht der Titel selbst).
 */
export function pickMobileBrowseMetaIndexes(
  cells: MobileBrowseCellText[],
  titleIndex: number,
  excludeIndexes: number[] = [],
): number[] {
  const excluded = new Set(excludeIndexes.filter((index) => index >= 0));
  const start = titleIndex >= 0 ? titleIndex + 1 : 0;
  const indexes: number[] = [];
  for (let i = start; i < cells.length && indexes.length < MOBILE_BROWSE_META_COUNT; i++) {
    if (excluded.has(i)) continue;
    const text = cells[i]?.text.trim() ?? "";
    if (isEmptyBrowseTitleText(text)) continue;
    indexes.push(i);
  }
  return indexes;
}

/** Spaltenüberschriften, die eine Status-/Badge-Spalte kennzeichnen. */
export function isBrowseStatusHeader(label: string): boolean {
  const normalized = label.trim().toLowerCase();
  return normalized === "status" || normalized === "zustand" || normalized === "state";
}

/** Index der Status-Spalte in den Datenzellen, sonst -1. */
export function pickBrowseStatusColumnIndex(
  cells: MobileBrowseCellText[],
  headerForCell: (cellIndex: number) => string,
): number {
  for (let cellIndex = 0; cellIndex < cells.length; cellIndex++) {
    if (!isBrowseStatusHeader(headerForCell(cellIndex))) continue;
    if (isEmptyBrowseTitleText(cells[cellIndex]?.text ?? "")) continue;
    return cellIndex;
  }
  return -1;
}
