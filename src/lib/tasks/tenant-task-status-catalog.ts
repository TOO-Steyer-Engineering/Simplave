export const TENANT_TASK_STATUS_KINDS = ["active", "done", "cancelled"] as const;
export type TenantTaskStatusKind = (typeof TENANT_TASK_STATUS_KINDS)[number];

export type TenantTaskStatusCatalogRow = {
  statusKey: string;
  label: string;
  sortOrder: number;
  kind: TenantTaskStatusKind;
};

export const TENANT_TASK_STATUS_SEED: readonly TenantTaskStatusCatalogRow[] = [
  { statusKey: "open", label: "Offen", sortOrder: 10, kind: "active" },
  { statusKey: "in_progress", label: "In Bearbeitung", sortOrder: 20, kind: "active" },
  { statusKey: "question", label: "Rückfrage", sortOrder: 30, kind: "active" },
  { statusKey: "waiting", label: "Wartet auf Antwort", sortOrder: 40, kind: "active" },
  { statusKey: "deferred", label: "Zurückgestellt", sortOrder: 50, kind: "active" },
  { statusKey: "done", label: "Erledigt", sortOrder: 60, kind: "done" },
  { statusKey: "cancelled", label: "Storniert", sortOrder: 70, kind: "cancelled" },
];

export function catalogStatusKind(
  status: string,
  catalog: readonly TenantTaskStatusCatalogRow[],
): TenantTaskStatusKind | null {
  return catalog.find((row) => row.statusKey === status)?.kind ?? null;
}

export function isActiveCatalogStatus(
  status: string,
  catalog: readonly TenantTaskStatusCatalogRow[],
): boolean {
  return catalogStatusKind(status, catalog) === "active";
}

export function firstActiveStatusKey(
  catalog: readonly TenantTaskStatusCatalogRow[] | undefined,
): string | null {
  if (!catalog?.length) return null;
  const row = [...catalog].sort((a, b) => a.sortOrder - b.sortOrder).find((r) => r.kind === "active");
  return row?.statusKey ?? null;
}

/** Erster aktiver Status für Neuanlage — null wenn der Katalog keinen active-Eintrag hat. */
export function defaultCreateStatus(
  catalog: readonly TenantTaskStatusCatalogRow[],
): string | null {
  return firstActiveStatusKey(catalog);
}

export function assertStatusInCatalog(
  status: string,
  catalog: readonly TenantTaskStatusCatalogRow[],
): boolean {
  return catalog.some((row) => row.statusKey === status);
}

export function catalogStatusLabel(
  status: string,
  catalog: readonly TenantTaskStatusCatalogRow[],
): string | null {
  return catalog.find((row) => row.statusKey === status)?.label ?? null;
}

export function isDefaultSeedStatusLabel(status: string, label: string): boolean {
  const seedDefault = TENANT_TASK_STATUS_SEED.find((row) => row.statusKey === status)?.label;
  return seedDefault !== undefined && label === seedDefault;
}

export function displayTaskStatusLabel(
  status: string,
  catalog: readonly TenantTaskStatusCatalogRow[],
  t: (key: string) => string,
): string {
  const catalogLabel = catalogStatusLabel(status, catalog);
  const i18nKey = `dashboard.tasks.status.${status}`;
  const i18nLabel = t(i18nKey);

  // Mandanten-Umbenennung oder unbekannter Key — Katalog-Label ist maßgeblich.
  if (catalogLabel && !isDefaultSeedStatusLabel(status, catalogLabel)) {
    return catalogLabel;
  }

  if (i18nLabel !== i18nKey) return i18nLabel;

  return catalogLabel ?? status;
}

export function activeStatusKeys(catalog: readonly TenantTaskStatusCatalogRow[]): string[] {
  return catalog.filter((row) => row.kind === "active").map((row) => row.statusKey);
}

export type CatalogMutationError =
  | "not_found"
  | "system"
  | "last_active"
  | "same_target"
  | "invalid_target"
  | "empty_label"
  | "not_permutation";

const MAX_LABEL = 80;

export function validateStatusLabel(
  label: string,
): { ok: true; label: string } | { ok: false; error: "empty_label" } {
  const next = label.trim();
  if (!next || next.length > MAX_LABEL) return { ok: false, error: "empty_label" };
  return { ok: true, label: next };
}

export function validateDeleteStatus(
  sourceKey: string,
  targetKey: string,
  catalog: readonly TenantTaskStatusCatalogRow[],
): { ok: true } | { ok: false; error: CatalogMutationError } {
  const source = catalog.find((row) => row.statusKey === sourceKey);
  if (!source) return { ok: false, error: "not_found" };
  if (source.kind !== "active") return { ok: false, error: "system" };
  if (sourceKey === targetKey) return { ok: false, error: "same_target" };
  const target = catalog.find((row) => row.statusKey === targetKey);
  if (!target) return { ok: false, error: "invalid_target" };
  const remainingActive = catalog.filter(
    (row) => row.kind === "active" && row.statusKey !== sourceKey,
  );
  if (remainingActive.length === 0) return { ok: false, error: "last_active" };
  return { ok: true };
}

export function validateReorderKeys(
  keysInOrder: string[],
  catalog: readonly TenantTaskStatusCatalogRow[],
): { ok: true } | { ok: false; error: "not_permutation" } {
  const expected = new Set(catalog.map((row) => row.statusKey));
  if (keysInOrder.length !== expected.size) return { ok: false, error: "not_permutation" };
  const seen = new Set<string>();
  for (const key of keysInOrder) {
    if (!expected.has(key) || seen.has(key)) return { ok: false, error: "not_permutation" };
    seen.add(key);
  }
  return { ok: true };
}
