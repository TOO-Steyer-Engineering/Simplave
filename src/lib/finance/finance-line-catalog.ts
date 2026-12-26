export type LineCatalogKind = "unit" | "description" | "subject";

export function normalizeCatalogLabel(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function shouldRememberCatalogLabel(
  kind: LineCatalogKind,
  label: string,
  rememberDescription: boolean,
): boolean {
  if (!normalizeCatalogLabel(label)) return false;
  return kind === "unit" || rememberDescription;
}

export function catalogContainsLabel(catalog: string[], label: string): boolean {
  const key = normalizeCatalogLabel(label).toLowerCase();
  if (!key) return false;
  return catalog.some((item) => normalizeCatalogLabel(item).toLowerCase() === key);
}

export function mergeCatalogLabels(catalog: string[], current: string): string[] {
  const byKey = new Map<string, string>();
  for (const item of catalog) {
    const normalized = normalizeCatalogLabel(item);
    if (normalized) byKey.set(normalized.toLowerCase(), normalized);
  }
  const currentNormalized = normalizeCatalogLabel(current);
  if (currentNormalized && !byKey.has(currentNormalized.toLowerCase())) {
    byKey.set(currentNormalized.toLowerCase(), currentNormalized);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}
