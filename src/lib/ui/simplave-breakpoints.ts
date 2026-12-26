/** Phone chrome (Fußleiste + Hub). */
export const SIMPLAVE_PHONE_MAX_PX = 768;

/**
 * Tablet chrome (Schiene links) nur im Hochformat; darunter Phone, darüber Desktop-Header ohne
 * Seitenleiste. iPads im Querformat (ab 1024px) bekommen die Desktop-Ansicht.
 */
export const SIMPLAVE_TABLET_MAX_PX = 1024;

/** Tagesband-Spalte standardmäßig offen erst ab dieser Breite (392px Spalte + Platz für Inhalt). */
export const SIMPLAVE_DAY_COLUMN_MIN_PX = 1280;

export const SIMPLAVE_TABLET_RAIL_PX = 86;
export const SIMPLAVE_DAY_COLUMN_PX = 392;
export const SIMPLAVE_DESKTOP_TOPBAR_PX = 60;

/** Gemeinsamer Eckenradius der Desktop-Topbar (zwischen eckig und Pill). */
export const SIMPLAVE_DESKTOP_HEADER_RADIUS_CLASS = "rounded-[5px]";

/** Outline-Knöpfe in der Desktop-Topbar (Module, Erstellen, Projekte): 36px. */
export const SIMPLAVE_DESKTOP_HEADER_ACTION_CLASS =
  `flex h-9 shrink-0 items-center ${SIMPLAVE_DESKTOP_HEADER_RADIUS_CLASS} border border-[var(--color-divider)] bg-transparent px-3.5 text-[13px]`;

/** Quadratische Icon-Knöpfe derselben Zeile (Suche, Chat, Atlas). */
export const SIMPLAVE_DESKTOP_HEADER_ICON_ACTION_CLASS =
  `flex size-9 shrink-0 items-center justify-center ${SIMPLAVE_DESKTOP_HEADER_RADIUS_CLASS} border border-[var(--color-divider)] bg-transparent`;

export type SimplaveLayout = "phone" | "tablet" | "desktop";

export function simplaveLayoutForWidth(width: number): SimplaveLayout {
  if (width < SIMPLAVE_PHONE_MAX_PX) return "phone";
  if (width < SIMPLAVE_TABLET_MAX_PX) return "tablet";
  return "desktop";
}

export function simplaveShowDayColumn(width: number): boolean {
  return width >= SIMPLAVE_DAY_COLUMN_MIN_PX;
}

/** Chat/Atlas füllen den Inhaltsbereich (Phone + Tablet); Desktop bleibt schwebend. */
export function shouldFillChatStage(layout: SimplaveLayout): boolean {
  return layout !== "desktop";
}
