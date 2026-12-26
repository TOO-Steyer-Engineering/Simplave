/** Tabellenzelle: kein Platzhalter-Text bei „alle“, stattdessen Gedankenstrich. */
export function scopeDimensionCellText(label: string, allLabel: string): string {
  return label === allLabel ? "—" : label;
}

export function scopeDimensionCellTitle(label: string, allLabel: string): string | undefined {
  return label === allLabel ? undefined : label;
}
