import { cn } from "@/lib/utils";

/**
 * Feste schmale Kompakt-Rail (eine Spalte).
 * Breite so, dass typische DE-Labels (Unternehmen, Organigramm) bei 10px passen.
 */
export const SIDEBAR_WIDTH_COMPACT = "5.75rem";

/**
 * Header-Chrome (Suche, Erstellen): Icon-Collapse ODER Kompakt-Dichte.
 * Die Kompakt-Rail ist zu schmal für Placeholder + „Erstellen“ + Einklappen.
 */
export const SIDEBAR_HEADER_CHROME_NARROW_SEARCH_WRAP_CLASS = cn(
  "px-2 py-1",
  "group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0",
  "group-data-[nav-density=compact]/sidebar-wrapper:flex group-data-[nav-density=compact]/sidebar-wrapper:justify-center group-data-[nav-density=compact]/sidebar-wrapper:px-0",
);

export const SIDEBAR_HEADER_CHROME_NARROW_CREATE_ROW_CLASS = cn(
  "flex min-w-0 items-center gap-1 px-2 py-1",
  "group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1 group-data-[collapsible=icon]:px-0",
  "group-data-[nav-density=compact]/sidebar-wrapper:flex-col group-data-[nav-density=compact]/sidebar-wrapper:justify-center group-data-[nav-density=compact]/sidebar-wrapper:gap-1 group-data-[nav-density=compact]/sidebar-wrapper:px-0",
);

export const SIDEBAR_HEADER_CHROME_NARROW_CREATE_WRAP_CLASS =
  "inline-flex min-w-0 flex-1 items-center group-data-[collapsible=icon]:flex-none group-data-[nav-density=compact]/sidebar-wrapper:flex-none";

export const SIDEBAR_HEADER_CHROME_NARROW_CREATE_WIDTH_CLASS =
  "max-w-none w-full group-data-[collapsible=icon]:w-8 group-data-[nav-density=compact]/sidebar-wrapper:w-8";

export const SIDEBAR_HEADER_CHROME_NARROW_CREATE_TRIGGER_CLASS = cn(
  "h-8 min-h-8 max-h-8 w-full justify-start",
  "group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:max-h-8 group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-2",
  "group-data-[collapsible=icon]:[&>svg:last-of-type]:hidden",
  "group-data-[nav-density=compact]/sidebar-wrapper:size-8 group-data-[nav-density=compact]/sidebar-wrapper:max-h-8 group-data-[nav-density=compact]/sidebar-wrapper:w-8 group-data-[nav-density=compact]/sidebar-wrapper:justify-center group-data-[nav-density=compact]/sidebar-wrapper:px-2",
  "group-data-[nav-density=compact]/sidebar-wrapper:[&>svg:last-of-type]:hidden",
);

export const SIDEBAR_HEADER_CHROME_NARROW_CREATE_LABEL_CLASS =
  "truncate group-data-[collapsible=icon]:hidden group-data-[nav-density=compact]/sidebar-wrapper:hidden";

export function sidebarCompactItemClass(className?: string) {
  return cn(
    "h-auto! min-h-0 w-full flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-center",
    "[&_svg]:size-5 [&>span:last-child]:overflow-visible [&>span:last-child]:whitespace-normal",
    className,
  );
}

export function sidebarCompactItemContentClass(level: "top" | "sub" = "top") {
  return cn(
    "flex w-full flex-col items-center gap-0.5 text-center",
    level === "top" ? "[&_svg]:size-5" : "[&_svg]:size-4",
  );
}

export function sidebarCompactLabelClass(level: "top" | "sub" = "top") {
  return cn(
    "w-full px-0.5 text-center leading-tight whitespace-nowrap",
    level === "top" ? "text-[10px] font-medium" : "text-[9px] font-medium",
  );
}

/** Kompakt: keine Linkseinrückung — gleiche Spalte wie die Hubs. */
export function sidebarCompactSubmenuIndentClass(className?: string) {
  return cn("pl-0", className);
}
