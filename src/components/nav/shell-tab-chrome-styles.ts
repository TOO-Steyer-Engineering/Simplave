import { cn } from "@/lib/utils";

/** Abstand zwischen Tabs und Admin-Selects im gemeinsamen Track. */
export const SHELL_TAB_CHROME_GAP_CLASS = "gap-1.5";

/** Gleicher Pill-Radius für Tabs und Admin-Selects. */
export const SHELL_TAB_CHROME_RADIUS_CLASS = "rounded-lg";

/**
 * Gemeinsame Typo/Padding/Höhe/Radius für ContextTabs und Admin-Selects.
 * h-7 wie die Shell-Header-Buttons (`LIST_BROWSE_SHELL_HEADER_BUTTON_CLASS`) —
 * ohne overflow-hidden, sonst werden Unterlängen (g, p, y) abgeschnitten.
 */
export const SHELL_TAB_CHROME_ITEM_CLASS = cn(
  "h-7 min-h-7 max-h-7 shrink-0",
  SHELL_TAB_CHROME_RADIUS_CLASS,
  "border border-transparent px-2.5 py-0.5 text-sm font-medium leading-none whitespace-nowrap",
);

/**
 * Shell-Subheader TabsList: kein eigenes Well, keine h-8 — Höhe kommt von den Items.
 */
export const SHELL_CONTEXT_TABS_LIST_CLASS = cn(
  "h-7 max-h-7 bg-transparent p-0 rounded-[5px]",
  "justify-start flex-none w-max flex-nowrap",
  SHELL_TAB_CHROME_GAP_CLASS,
  "text-foreground",
);

/** Aktive Fläche (Sekundärkontrast) — Tabs `data-active` und Admin-NativeSelect. */
export const SHELL_TAB_CHROME_ACTIVE_SURFACE = cn(
  // Ausgewählt überall gleich: helle Fläche und dunkle Schrift in der Firmenfarbe, kein Rahmen.
  "bg-[var(--theme-tint)] text-[var(--theme-ink)] shadow-none dark:border-transparent",
);

/**
 * Shell-Subheader Tabs: dunkle Schrift wie der globale Erstellen-Button.
 */
export const SHELL_CONTEXT_TABS_TRIGGER_CLASS = cn(
  SHELL_TAB_CHROME_ITEM_CLASS,
  "flex-none w-max",
  "text-foreground hover:text-foreground dark:text-foreground dark:hover:text-foreground",
  "data-active:bg-[color-mix(in_srgb,var(--theme-brand-secondary)_22%,var(--shell-card-bg))] data-active:text-foreground data-active:shadow-none",
  "dark:data-active:border-transparent dark:data-active:bg-[color-mix(in_srgb,var(--theme-brand-secondary)_28%,transparent)] dark:data-active:text-foreground",
);

/**
 * Admin-Hub NativeSelect im gemeinsamen Tab-Chrome: gleiche Maße/Fläche wie TabsTrigger.
 */
export const SHELL_TAB_CHROME_NATIVE_SELECT_CLASS = cn(
  SHELL_TAB_CHROME_ITEM_CLASS,
  "w-auto min-w-[9rem] max-w-[14rem] bg-transparent text-foreground shadow-none",
  "data-[size=sm]:h-7 data-[size=sm]:rounded-lg",
  "hover:bg-transparent focus-visible:border-transparent",
);
