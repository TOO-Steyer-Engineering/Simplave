import { cn } from "@/lib/utils";

/**
 * Zentrale Listen-/Browse-Tabellen (Referenz: docs/internal/LIST_TABLE_AND_VIEW_MODAL_PATTERN.md).
 * Features: AppTable, sticky thead, Spalten-Resize (onResizeStart), Spalten-Sichtbarkeit (useListBrowseTableLayout).
 */

/** Tabelle füllt die Card-Breite; Restplatz via ListBrowseTableColGroup proportional auf Spalten. */
export const LIST_TABLE_WIDTH_CLASS = "w-full table-fixed";

export const LIST_TABLE_CLASS = LIST_TABLE_WIDTH_CLASS;

/** Scroll-Hülle für lange Listen (Dialoge, Berichte ohne Browse-Slot). */
export const LIST_TABLE_SCROLL_CLASS =
  "max-h-[min(calc(100dvh-14rem),56rem)] overflow-x-auto max-md:overflow-x-hidden overflow-y-auto overscroll-contain w-full min-w-0 max-w-full";

/** Split-Header: kein festes Gutter — sonst wirkt eine leere Tabelle wie eine Extra-Scrollbar. */
export const LIST_TABLE_SCROLL_GUTTER_CLASS = "";

/** Scroll-Hülle wenn AppTable `fillHeight` in flex-Layout (Legacy). */
export const LIST_TABLE_SCROLL_FILL_CLASS =
  "min-h-0 flex-1 overflow-x-auto max-md:overflow-x-hidden overflow-y-auto overscroll-contain w-full min-w-0 max-w-full";

/**
 * Module-Hub unter L3-Tabs: Flex-Kette für Browse-Listen.
 * Nicht `space-y-4` — sonst greifen `flex-1`/`min-h-0` der Panels nicht und
 * Tabellen wachsen ohne inneren Scroll (Shell-Scroll ist gesperrt).
 */
export const MODULE_HUB_PAGE_FRAME_CLASS =
  "flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-hidden";

/** Hub-Inhalt unter L3-Tabs — Resthöhe für Browse-Listen mit gesperrtem Shell-Scroll. */
export const MODULE_HUB_PAGE_PANEL_CLASS =
  "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden";

/** Browse-Listen: füllt Main-Viewport; Tabelle in `ListBrowseTableSlot`. */
export const LIST_BROWSE_PAGE_FRAME_CLASS =
  "flex min-h-0 flex-1 flex-col gap-2 overflow-hidden min-w-0";

/** Handy: gleiche Füllhöhe wie Desktop — Liste scrollt im Slot, n/n bleibt sichtbar. */
export const LIST_BROWSE_PAGE_FRAME_MOBILE_CLASS =
  "flex min-h-0 min-w-0 max-h-full flex-1 flex-col gap-0 overflow-hidden";

/** Resthöhe für adaptive Browse-Tabelle (`ListBrowseTableSlot`). */
export const LIST_BROWSE_TABLE_SLOT_CLASS = "flex min-h-0 min-w-0 flex-1 flex-col";

/** Handy: Slot ist der eine Listen-Scroller unter Kopf/Toolbar. */
export const LIST_BROWSE_TABLE_SLOT_MOBILE_CLASS =
  "flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-none touch-pan-y";

/** Split-Header-Scroller: Slot-Name für die unsichtbare Kopf-Scrollbar (globals.css). */
export const LIST_TABLE_HEADER_SCROLL_SLOT = "app-table-header-scroll";

/** Getrennter Tabellenkopf — horizontal mit dem Körper, ohne eigene Leiste. */
export const LIST_TABLE_HEADER_SCROLL_CLASS =
  "shrink-0 overflow-x-auto overflow-y-hidden rounded-none";

/** thead-Hintergrund — gleiche Kartenfläche wie AppTable-Hülle / Trend-Panel. */
export const LIST_TABLE_HEADER_BG_CLASS = "bg-[var(--shell-card-bg)]";

/** thead sticky (einzeilige Listen-Tabellen). */
export const LIST_TABLE_HEADER_STICKY_CLASS = cn(
  "sticky top-0 z-10",
  LIST_TABLE_HEADER_BG_CLASS,
  "[&_th]:bg-[var(--shell-card-bg)] [&_th]:shadow-[0_1px_0_0_var(--shell-border-subtle)]",
);

/** Kompakte Controls in thead (Select, Datum). */
export const LIST_TABLE_HEAD_CONTROL_CLASS =
  "h-7 w-full min-w-0 px-1.5 text-xs shadow-none";

/** Label + Control untereinander im sticky thead. */
export const LIST_TABLE_HEAD_STACK_CLASS = "flex min-w-0 flex-col gap-1 py-0.5";

/** Sticky-Kopfzellen — einheitliche Zeilenhöhe, Inhalt per truncate. */
export const LIST_TABLE_HEAD_STICKY_CLASS = cn(
  "sticky top-0 z-10",
  LIST_TABLE_HEADER_BG_CLASS,
  "h-10 align-middle",
  "shadow-[0_1px_0_0_var(--shell-border-subtle)]",
);

/** Standard-Header: eine Zeile, Ellipsis bei engen Spalten. */
export const LIST_TABLE_HEAD_CLASS =
  "whitespace-nowrap font-[family-name:var(--font-heading)] text-[10.5px] font-semibold uppercase tracking-[0.12em] leading-none text-[var(--color-neutral-700)]";

export const LIST_TABLE_CELL_CLASS = "text-sm";
export const LIST_TABLE_CELL_MUTED_CLASS = "text-xs text-muted-foreground";
export const LIST_TABLE_CELL_MONO_CLASS = "font-mono text-xs text-muted-foreground";

/** Name-/Label-Spalte: begrenzte Breite + Ellipsis im Inhalt. */
export const LIST_TABLE_NAME_CELL_CLASS = "max-w-0 overflow-hidden";

/** Name-/Label-Spalte mit Zeilenumbruch (z. B. rowSpan-Gruppierung). */
export const LIST_TABLE_WRAP_NAME_CELL_CLASS =
  "max-w-0 whitespace-normal break-words align-middle leading-snug";

/** Primärer Link in Name-Spalten (block + truncate). */
export const LIST_TABLE_PRIMARY_LINK_CLASS =
  "ui-link block w-full truncate text-left font-medium";

/** Allgemeine Text-Spalte mit Ellipsis. */
export const LIST_TABLE_TRUNCATE_CELL_CLASS = "max-w-0 truncate";

/** Häufige Spaltenbreiten (module können erweitern oder überschreiben). */
export const LIST_TABLE_COL_COMMON = {
  id: "w-[88px] min-w-[72px]",
  name: "w-[min(180px,16vw)] min-w-[120px]",
  status: "w-[84px] min-w-[72px] whitespace-nowrap",
  actions: "w-[96px] min-w-[88px]",
} as const;

export function listTableHeadCol(columnClass?: string): string {
  return cn(columnClass, LIST_TABLE_HEAD_CLASS);
}

export function listTableCellCol(
  columnClass?: string,
  variant: "default" | "muted" | "mono" = "default",
): string {
  const textClass =
    variant === "muted"
      ? LIST_TABLE_CELL_MUTED_CLASS
      : variant === "mono"
        ? LIST_TABLE_CELL_MONO_CLASS
        : LIST_TABLE_CELL_CLASS;
  return cn(columnClass, textClass);
}

export function listTableNameCellCol(columnClass?: string): string {
  return cn(columnClass, LIST_TABLE_NAME_CELL_CLASS, LIST_TABLE_CELL_CLASS);
}

export function listTableWrapNameCellCol(columnClass?: string): string {
  return cn(columnClass, LIST_TABLE_WRAP_NAME_CELL_CLASS, LIST_TABLE_CELL_CLASS);
}

export function listTableTruncateCellCol(columnClass?: string): string {
  return cn(columnClass, LIST_TABLE_TRUNCATE_CELL_CLASS, LIST_TABLE_CELL_CLASS);
}

/** Kurze Overview-Tabellen ohne Browse-ColGroup (table-auto statt table-fixed). */
export const OVERVIEW_TABLE_CLASS = "w-full";

/** AppTable-Hülle — ohne Außenrahmen, Fläche bleibt die Shell. */
export const APP_TABLE_SHELL_SURFACE_CLASS =
  "rounded-none border-0 bg-transparent";

/** Split-/Hub-Arbeitsfläche ohne äußeren Kasten. */
export const HUB_SHELL_CLASS =
  "flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-transparent shadow-none";

/**
 * AppTable ohne eigene Karte — wenn bereits in `ui-section` / TreePageSection
 * (kein Box-in-Box).
 */
export const APP_TABLE_SHELL_INSET_CLASS =
  "rounded-none border-0 bg-transparent shadow-none";

/** Kompakte Zahlenspalten in Overview-Panels. */
export const OVERVIEW_NUM_HEAD_CLASS =
  "min-w-[6.5rem] w-[6.5rem] text-right text-xs font-medium leading-tight text-muted-foreground whitespace-normal";

export const OVERVIEW_NUM_HEAD_WIDE_CLASS =
  "min-w-[8.5rem] w-[8.5rem] text-right text-xs font-medium leading-tight text-muted-foreground whitespace-normal";

/** Betragsspalte — breit genug für große EUR-Werte (z. B. 398.372,30 €). */
export const OVERVIEW_AMOUNT_HEAD_CLASS =
  "min-w-[10.5rem] w-[10.5rem] text-right text-xs font-medium leading-tight text-muted-foreground whitespace-normal";

/** Überschreibt AppTableCell-Ellipsis für vollständige Betragsanzeige. */
export const OVERVIEW_AMOUNT_CELL_CLASS =
  "overflow-visible whitespace-nowrap text-right tabular-nums font-medium";
