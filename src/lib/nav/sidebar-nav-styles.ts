import { cn } from "@/lib/utils";

/** Höhe der Tenant-Zeile in der Sidebar (nicht Content-Header). */
export const SHELL_STRIP_HEIGHT_CLASS = "h-[41px]";
/** Offset unter der Tenant-Zeile; unbenutzt außer Definition. */
export const SHELL_STRIP_TOP_CLASS = "top-[41px]";

/** Ebene 0 – Sektions-Header (Einstellungen, Projekte, …): am dezentesten. */
export const sidebarSectionHeaderButtonClass =
  "data-active:bg-sidebar-primary/30 data-active:text-sidebar-primary-foreground";

/** Ebene 1 – Parent mit aktivem Unterpunkt (z. B. „Nummernkreise“). */
export const sidebarNavParentActiveClass =
  "data-active:bg-sidebar-primary/55 data-active:text-sidebar-primary-foreground";

/** Ebene 2 – Blatt / aktuelle Seite: voller Kontrast. */
export const sidebarNavLeafActiveClass =
  "data-active:bg-sidebar-primary data-active:text-sidebar-primary-foreground";

export type SidebarNavActiveLevel = "none" | "ancestor" | "leaf";

export function sidebarNavActiveLevelClass(level: SidebarNavActiveLevel): string {
  switch (level) {
    case "ancestor":
      return sidebarNavParentActiveClass;
    case "leaf":
      return sidebarNavLeafActiveClass;
    default:
      return "";
  }
}

function subItemTreeContainsActive(
  sub: { href: string; subItems?: { href: string; subItems?: { href: string }[] }[] },
  activeHref: string,
): boolean {
  if (activeHref === sub.href) return true;
  return (sub.subItems ?? []).some(
    (nested) =>
      activeHref === nested.href ||
      (nested.subItems ?? []).some((deep) => activeHref === deep.href),
  );
}

/** Aktive Ebene für Sektions-Einträge mit optionalen subItems. */
export function getSectionItemActiveLevel(
  item: { href: string; subItems?: { href: string; subItems?: { href: string }[] }[] },
  activeHref: string | null,
): SidebarNavActiveLevel {
  if (!activeHref) return "none";
  const subs = item.subItems ?? [];
  if (subs.some((sub) => subItemTreeContainsActive(sub, activeHref))) return "ancestor";
  if (activeHref === item.href) return "leaf";
  return "none";
}

/** Aktive Ebene für Sidebar-Unterpunkt mit optionalen verschachtelten subItems. */
export function getSidebarSubItemActiveLevel(
  sub: { href: string; subItems?: { href: string }[] },
  activeHref: string | null,
): SidebarNavActiveLevel {
  if (!activeHref) return "none";
  if ((sub.subItems ?? []).some((nested) => activeHref === nested.href)) return "ancestor";
  if (activeHref === sub.href) return "leaf";
  return "none";
}

/** Zusatzklassen für Sidebar-Sektions-Extras (Benachrichtigungen, KI) – gleiche Zeilenhöhe wie Menü (h-8 via SidebarMenuButton). */
export function sidebarNavSectionExtraClass(className?: string) {
  return cn("w-full gap-2 text-xs uppercase tracking-wider", className);
}

export type ShellUtilityPlacement = "footer" | "header";

/** Footer-Toolbar (Glocke, Atlas): ohne Default-Kante/Fläche, Hover und Aktiv bleiben. */
export function sidebarFooterUtilityButtonClass(className?: string) {
  return cn(
    "rounded-md border border-transparent bg-transparent shadow-none",
    "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
    className,
  );
}

/** Header-Toolbar: borderlos/transparent, gleiche Fläche wie Shell-Header. */
export function shellHeaderUtilityButtonClass(className?: string) {
  return cn(
    "rounded-md border border-transparent bg-transparent shadow-none text-[var(--shell-text-secondary)]",
    "hover:border-transparent hover:bg-transparent hover:text-[var(--shell-text-primary)]",
    className,
  );
}

export function shellUtilityButtonClass(
  placement: ShellUtilityPlacement,
  className?: string,
) {
  return placement === "header"
    ? shellHeaderUtilityButtonClass(className)
    : sidebarFooterUtilityButtonClass(className);
}

/** Geöffnetes Atlas-/Chat-Panel: Sekundärhintergrund am Toolbar-Button. */
export function shellUtilityButtonActiveClass(placement: ShellUtilityPlacement) {
  return placement === "header"
    ? "bg-[var(--shell-muted-bg)] text-[var(--shell-text-primary)] hover:bg-[var(--shell-muted-bg)] hover:text-[var(--shell-text-primary)]"
    : "border-transparent bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
}

export function shellUtilityButtonLayoutClass(placement: ShellUtilityPlacement) {
  return placement === "header"
    ? "relative z-10 w-auto flex-none justify-center overflow-visible"
    : "relative z-10 min-w-0 w-full justify-start overflow-visible group-data-[collapsible=icon]:w-auto group-data-[collapsible=icon]:justify-center";
}

export function shellUtilityBadgeRingClass(placement: ShellUtilityPlacement) {
  return placement === "header" ? "ring-[var(--shell-main-bg)]" : "ring-sidebar";
}

/** Stempeluhr im Footer: gleiche Kante und gleicher Radius wie Glocke und Atlas. */
export function sidebarFooterPunchButtonClass(className?: string) {
  return sidebarFooterUtilityButtonClass(className);
}

/** Mobile-Hub: Mandant- und Konto-Trigger ohne Hover-Fläche. */
export const SIDEBAR_HUB_MENU_TRIGGER_CLASS =
  "hover:bg-transparent hover:text-[var(--shell-text-primary)] active:bg-transparent active:text-[var(--shell-text-primary)] data-open:hover:bg-transparent data-open:hover:text-[var(--shell-text-primary)]";
