/** Gemeinsames Layout für Overview-Dashboards (Finance, HR, Manager, CRM, …). */

import { APP_TABLE_SHELL_SURFACE_CLASS } from "@/lib/ui/list-table-patterns";

/** Kartenfläche — dezente Kante ohne Schatten (wie ui-stat-card). */
export const OVERVIEW_PANEL_SURFACE_CLASS = APP_TABLE_SHELL_SURFACE_CLASS;

/** KPI-Zeile — bündig mit Panel-Karten darunter (kein Extra-Padding). */
export const OVERVIEW_KPI_STRIP_CLASS = "space-y-4";

/** Tabellen-/Chart-Panel mit Kartenfläche (ohne eingebettete AppTable). */
export const OVERVIEW_PANEL_CLASS = `flex min-w-0 flex-col gap-3 p-4 ${OVERVIEW_PANEL_SURFACE_CLASS}`;

/** Wrapper für Übersichts-Tabellen: Titel oben, AppTable bringt eigene Kartenhülle. */
export const OVERVIEW_TABLE_PANEL_CLASS = "flex min-w-0 flex-col gap-3";

/** Volle Höhe (z. B. CRM-Pipeline-Board). */
export const OVERVIEW_PANEL_FLUSH_CLASS = `flex min-h-0 flex-1 flex-col overflow-hidden ${OVERVIEW_PANEL_SURFACE_CLASS}`;

export const OVERVIEW_KPI_CARD_CLASS =
  "ui-stat-card ui-card-hover flex h-full min-h-0 flex-col min-w-0";

/** Volle Seitenbreite — max. 4 KPIs pro Zeile. */
export const OVERVIEW_KPI_GRID_CLASS = "mt-2 grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-stretch";

/** In halber Spalte / Modul-Panel — nur 2 Spalten, damit Karten lesbar bleiben. */
export const OVERVIEW_KPI_GRID_PANEL_CLASS = "mt-2 grid grid-cols-2 gap-3 items-stretch";

export const OVERVIEW_SECTION_TITLE_CLASS =
  "text-sm font-semibold text-[var(--shell-text-primary)]";

export const OVERVIEW_SECTION_SUBTITLE_CLASS = "text-xs font-medium text-muted-foreground";

/** Gleich hohe Dashboard-Spalten (Trend, Bewegungsmodule). */
export const OVERVIEW_COLUMN_CLASS = "flex h-full min-h-0 flex-col";

export const OVERVIEW_COLUMN_BODY_CLASS = "mt-2 flex min-h-[11rem] flex-1 flex-col";

export const OVERVIEW_COLUMN_FOOTER_CLASS = "mt-auto shrink-0 space-y-2 pt-2";

export const OVERVIEW_KPI_LABEL_CLASS =
  "ui-stat-card-label line-clamp-2 min-h-[2.25rem] leading-snug";

export const OVERVIEW_KPI_VALUE_CLASS =
  "ui-stat-card-value min-h-[1.375rem] text-base leading-tight tabular-nums sm:text-lg";

export const OVERVIEW_KPI_COUNT_CLASS = "mt-auto pt-1 text-xs text-muted-foreground";

/** Footer in Modul-Hüllen (ohne Trennlinie). */
export const OVERVIEW_MODULE_FOOTER_CLASS = "mt-auto shrink-0 pt-2";
