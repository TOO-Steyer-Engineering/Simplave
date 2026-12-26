/** Handy: Inhalt füllt die Restfläche unter dem Shell-Kopf — ein Scroll-Port. */
export const MOBILE_FILL_VIEWPORT_CLASS =
  "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden";

/** Extra Boden, damit der letzte Block über Home-Indikator und Kartenrand bleibt. */
export const MOBILE_SCROLL_END_SPACER_CLASS =
  "pointer-events-none shrink-0 h-[max(4.5rem,calc(env(safe-area-inset-bottom,0px)+3rem))]";

/**
 * Shell-Kopf: 32px-Buttons (`size-8`). Island-Abstand setzt globals.css auf den Stage-Spacer.
 */
export const MOBILE_SHELL_HEADER_SAFE_AREA_CLASS = [
  "min-h-[36px]",
  "pl-[max(1rem,env(safe-area-inset-left,0px))]",
  "pr-[max(1rem,env(safe-area-inset-right,0px))]",
  "sm:min-h-[41px]",
  "sm:pl-[max(1.5rem,env(safe-area-inset-left,0px))]",
  "sm:pr-[max(1.5rem,env(safe-area-inset-right,0px))]",
].join(" ");

/** Handy: Attribut am Shell-Root. Island-Abstand sitzt am Stage-Spacer, nicht hier. */
export const MOBILE_SHELL_SAFE_TOP_ATTR = "data-shell-safe-top";

/** Handy: nicht mitscrollender Island-Abstand über dem Seiten-Scroller. */
export const MOBILE_SCROLL_SAFE_TOP_ATTR = "data-mobile-scroll-safe-top";

/** Overlay: gleiches Island-Padding wie In-Page-Chrome (`.mobile-overlay-safe`). */
export const MOBILE_OVERLAY_SAFE_AREA_CLASS = "mobile-overlay-safe";

/** Atlas/Chat: Header vollbreit wie Hub; Overlay-Safe nur unten. */
export const MOBILE_OVERLAY_CHROME_FLUSH_CLASS = "mobile-overlay-chrome-flush";

/** Handy: opaker Streifen am oberen Rand — ohne Backdrop-Blur, damit iOS die Kante nicht frosted. */
export const MOBILE_STATUS_SCRIM_ATTR = "data-mobile-status-scrim";

/** Handy: Fläche zwischen Statusleiste und unterem Chrome-Dock — Atlas/Chat/Benachrichtigungen. */
export const MOBILE_APP_STAGE_ATTR = "data-mobile-app-stage";

/**
 * In-Page-Kopf: eigene shrink-0-Zeile, links angeschlagen.
 * Nicht an die ganze Seite hängen — sonst sampled Liquid Glass die Knöpfe.
 */
export const MOBILE_FIRST_CHROME_ROW_CLASS = [
  "flex min-h-[36px] shrink-0 items-center justify-start gap-2 overflow-x-auto",
  "border-b border-[var(--shell-border-subtle)] px-3 pb-1.5 touch-none",
].join(" ");

export const MOBILE_SIDEBAR_SHEET_INNER_ATTR = "data-mobile-sidebar-inner";

/** iOS-Tab: 44pt Tippfläche, 11pt Label (HIG-Minimum), gleiche Icons wie Desktop. */
export const MOBILE_TAB_ITEM_CLASS =
  "relative flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1 text-[11px] font-medium leading-none tracking-tight no-underline touch-manipulation select-none";

/** Burger/Glocke über Chat/Atlas: gleiche Spaltenbreite, flach wie Tab-Items. */
export const MOBILE_DOCK_EDGE_BUTTON_CLASS =
  "relative flex min-h-[44px] min-w-0 flex-1 items-center rounded-none border-0 bg-transparent shadow-none text-[var(--shell-text-muted)] touch-manipulation select-none";

/** Abstand der Dock-Kantenknöpfe zum Displayrand (~40px). */
export const MOBILE_DOCK_BAR_INSET_CLASS = "px-10";

/** Overlay-Fußzeile: rechtsbündig wie Desktop, 32px Tippfläche wie CloseButton (auch Button-als-Link). */
export const MOBILE_OVERLAY_FOOTER_ACTIONS_CLASS =
  "flex flex-row flex-nowrap items-center justify-end gap-2 max-md:[&>[data-slot=button]]:h-[32px] max-md:[&>[data-slot=button]]:min-h-[32px] max-md:[&>[data-slot=button]]:min-w-[3.5rem] max-md:[&>[data-slot=button]]:px-3 sm:[&>[data-slot=button]]:flex-none";

/** Handy: Footer über das Overlay-Padding ziehen, volle Breite, keine Kartenrundung. */
export const MOBILE_OVERLAY_FOOTER_FLUSH_CLASS =
  "mobile-overlay-footer-flush max-md:rounded-none";

export const MOBILE_OVERLAY_CLOSE_OFFSET_CLASS = "mobile-overlay-close absolute";

export const MOBILE_DIALOG_ACTIONS_OFFSET_CLASS = "mobile-overlay-close";

/**
 * Handy-Overlay-Kopf (Sheet/Dialog/Chat/Hub): 32px-Schließen in px-3 py-2,
 * gleiche Slot-Position wie `.mobile-overlay-close`.
 */
export const MOBILE_OVERLAY_CHROME_HEADER_CLASS = [
  "flex shrink-0 flex-row items-center",
  "min-h-[44px]",
  "border-b border-[var(--shell-border-subtle)]",
  "px-3 py-2",
  "pr-12",
].join(" ");

/** Handy-Overlay-Fläche: gleiche Farbe wie Shell, nicht bg-popover. */
export const MOBILE_OVERLAY_SURFACE_CLASS =
  "max-md:bg-[var(--shell-main-bg)] max-md:text-[var(--shell-text-primary)]";

/** iPhone-Fußleiste: etwas Luft oben, Home-Indikator unten, Kanten, opaker Hintergrund. */
export const MOBILE_TAB_BAR_SAFE_AREA_CLASS = [
  "pt-2",
  "pb-[max(0.5rem,env(safe-area-inset-bottom,0px))]",
  "pl-[env(safe-area-inset-left,0px)]",
  "pr-[env(safe-area-inset-right,0px)]",
].join(" ");
