import type { MailTagColor } from "./types";

/**
 * Tag-Katalog des Mail-Moduls (Outlook-Kategorien).
 * Die Zuordnung an der Nachricht laeuft ueber den Tag-Namen in
 * mail.email_messages.categories — deshalb sind Namen je Mandant eindeutig.
 */

export const DEFAULT_MAIL_TAG_NAME = "Nachverfolgung";
export const DEFAULT_MAIL_TAG_COLOR: MailTagColor = "amber";

export const MAIL_TAG_COLORS: MailTagColor[] = [
  "amber",
  "blue",
  "green",
  "red",
  "purple",
  "gray",
];

export const MAIL_TAG_NAME_MAX_LENGTH = 60;

/** Badge-Klassen je Farbe — bewusst statisch, damit Tailwind sie behaelt. */
const TAG_BADGE_CLASS: Record<MailTagColor, string> = {
  amber:
    "border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200",
  blue: "border-[var(--theme-brand-callout-border)] bg-[var(--theme-tint)] text-[var(--theme-ink)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)] dark:text-[var(--theme-ink)]",
  green:
    "border-green-300 bg-green-100 text-green-900 dark:border-green-800 dark:bg-green-950 dark:text-green-200",
  red: "border-red-300 bg-red-100 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200",
  purple:
    "border-[var(--theme-brand-callout-border)] bg-[var(--theme-tint)] text-[var(--theme-ink)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)] dark:text-[var(--theme-ink)]",
  gray: "border-border bg-muted text-muted-foreground",
};

/** Punkt-Klassen fuer die Farbauswahl im Picker. */
const TAG_DOT_CLASS: Record<MailTagColor, string> = {
  amber: "bg-amber-400",
  blue: "bg-[var(--color-accent-400)]",
  green: "bg-green-400",
  red: "bg-red-400",
  purple: "bg-[var(--color-accent-400)]",
  gray: "bg-[var(--color-neutral-400)]",
};

export function isMailTagColor(value: string): value is MailTagColor {
  return (MAIL_TAG_COLORS as string[]).includes(value);
}

export function mailTagBadgeClass(color: string): string {
  return TAG_BADGE_CLASS[isMailTagColor(color) ? color : "gray"];
}

export function mailTagDotClass(color: string): string {
  return TAG_DOT_CLASS[isMailTagColor(color) ? color : "gray"];
}

/** Leerzeichen normalisieren; leer bedeutet ungueltig. */
export function normalizeMailTagName(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, MAIL_TAG_NAME_MAX_LENGTH);
}
