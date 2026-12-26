export type TextColumnFilterOption = { value: string; label: string };

type BuildOptions = {
  /** Max. Einträge in der Dropdown-Liste (Default 100). */
  maxItems?: number;
  /** Leere Werte überspringen (Default true). */
  skipEmpty?: boolean;
  /** Anzeige-Label pro Wert (z. B. ID-Kürzel). */
  formatLabel?: (value: string) => string;
};

/**
 * Distinct-Werte aus Tabellendaten für Spaltenfilter-Dropdowns (Sort + Auswahlliste).
 * Erste Option ist immer „Alle“ mit leerem value.
 */
export function buildDistinctTextFilterOptions<T>(
  rows: readonly T[],
  getValue: (row: T) => string | null | undefined,
  allLabel: string,
  options?: BuildOptions,
): TextColumnFilterOption[] {
  const maxItems = options?.maxItems ?? 100;
  const skipEmpty = options?.skipEmpty ?? true;
  const byKey = new Map<string, string>();

  for (const row of rows) {
    const raw = getValue(row)?.trim() ?? "";
    if (skipEmpty && !raw) continue;
    const key = raw.toLowerCase();
    if (!byKey.has(key)) byKey.set(key, raw);
  }

  const values = [...byKey.values()].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" }),
  );

  return [
    { value: "", label: allLabel },
    ...values.slice(0, maxItems).map((value) => ({
      value,
      label: options?.formatLabel?.(value) ?? value,
    })),
  ];
}

/** Exakter Spaltenfilter (Dropdown-Auswahl). Leerer filterValue = kein Filter. */
export function matchesTextColumnFilter(
  cellValue: string | null | undefined,
  filterValue: string | undefined,
): boolean {
  const pick = filterValue?.trim() ?? "";
  if (!pick) return true;
  return (cellValue ?? "").trim() === pick;
}
