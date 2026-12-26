/**
 * Der synthetische Bereich „Vorgänge" und die reservierte Wurzel im
 * Unternehmens-Space.
 *
 * Die Kennung ist kein oCIS-Drive: sie darf nie an WebDAV oder die
 * Space-Pruefung. Der physische Ordner heisst immer `ERP` (ASCII); „Vorgänge"
 * ist nur die Beschriftung.
 */
export const FILES_CASES_SPACE_ID = "cases";

/** Physischer Name der reservierten Wurzel -- nicht uebersetzen. */
export const FILES_CASES_ROOT = "ERP";

export const FILES_ENTITY_KINDS = ["offer", "order", "invoice", "expense_receipt"] as const;

export type FilesEntityKind = (typeof FILES_ENTITY_KINDS)[number];

export type FilesCase = {
  kind: FilesEntityKind;
  entityId: string;
  number: string;
  title: string;
};

/**
 * Liegt dieser Pfad auf der reservierten Wurzel oder darunter?
 *
 * Unternehmens-Routen weisen genau diese Pfade ab. Ein Ordner `ERP` im
 * persoenlichen Space bleibt erlaubt -- die Pruefung bindet erst zusammen mit
 * der Unternehmens-Drive-Kennung.
 */
export function isReservedCompanyPath(path: string): boolean {
  const normalized = path.replace(/^\/+|\/+$/g, "");
  return normalized === FILES_CASES_ROOT || normalized.startsWith(`${FILES_CASES_ROOT}/`);
}

/**
 * Blendet die reservierte Wurzel aus der Unternehmens-Wurzel-Liste.
 *
 * Nur die Wurzel (`path === ""`): tiefer darf ein Eintrag `ERP` ein ganz
 * normaler Name sein -- er liegt dann nicht auf der reservierten Achse.
 */
export function hideReservedCompanyEntries<T extends { name: string }>(
  path: string,
  entries: T[],
): T[] {
  if (path !== "") return entries;
  return entries.filter((entry) => entry.name !== FILES_CASES_ROOT);
}

/**
 * Bereinigt eine Belegnummer zu einem Ordnernamen.
 *
 * Leer oder nur Trenner ergeben `vorgang`, damit MKCOL immer einen Namen hat.
 */
export function sanitizeFolderKey(number: string): string {
  const cleaned = number
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}._-]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return cleaned === "" ? "vorgang" : cleaned;
}

/**
 * Ordnername unter `ERP/{kind}/`.
 *
 * Bei Kollision haengt die erste 8 Zeichen der Entity-Id (ohne Bindestriche)
 * als Suffix. Der Mapping-Pfad aendert sich danach nicht mehr.
 */
export function buildFolderKey(number: string, entityId: string, collision = false): string {
  const base = sanitizeFolderKey(number);
  if (!collision) return base;
  const suffix = entityId.replace(/-/g, "").slice(0, 8);
  return suffix === "" ? `${base}-id` : `${base}-${suffix}`;
}

export function caseFolderPath(kind: FilesEntityKind, folderKey: string): string {
  return `${FILES_CASES_ROOT}/${kind}/${folderKey}`;
}

export function parseEntityKind(value: string | null | undefined): FilesEntityKind | null {
  if (value === undefined || value === null) return null;
  return (FILES_ENTITY_KINDS as readonly string[]).includes(value)
    ? (value as FilesEntityKind)
    : null;
}

/**
 * Primärvorgang: ein Beleg am Auftrag schreibt nur in den Auftragsordner.
 *
 * Andere Arten bleiben sie selbst. Fehlt `orderId`, bleibt der Beleg eigen.
 */
export function resolvePrimaryEntity(
  kind: FilesEntityKind,
  entityId: string,
  links: { orderId?: string | null } = {},
): { kind: FilesEntityKind; entityId: string } {
  const orderId = links.orderId?.trim() ?? "";
  if (kind === "expense_receipt" && orderId !== "") {
    return { kind: "order", entityId: orderId };
  }
  return { kind, entityId };
}

export function filesCaseHref(kind: FilesEntityKind, entityId: string): string {
  return `/dashboard/files?space=${FILES_CASES_SPACE_ID}&kind=${kind}&id=${entityId}`;
}

/**
 * Macht aus oCIS-Pfaden unter dem Fallordner relative Pfade fuer den Browser.
 *
 * Der Client darf `ERP/` nicht sehen und nicht an Unternehmens-Routen senden.
 */
export function relativizeCaseEntries<T extends { name: string; path: string }>(
  folderPath: string,
  entries: T[],
): T[] {
  const prefix = `${folderPath}/`;
  return entries.map((entry) => ({
    ...entry,
    path: entry.path.startsWith(prefix) ? entry.path.slice(prefix.length) : entry.name,
  }));
}
