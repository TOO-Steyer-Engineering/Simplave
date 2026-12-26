/** Kategorien der Schnellerfassung; Werte entsprechen project_site_log_entries.category. */
export const SITE_QUICK_CATEGORIES = ["event", "obstruction", "important", "meeting"] as const;
export type SiteQuickCategory = (typeof SITE_QUICK_CATEGORIES)[number];

/** Was das Plus anbietet; „Mangel / Aufgabe“ schaltet die Aufgabe gleich mit ein. */
export const SITE_QUICK_ACTIONS = ["photo", "note", "obstruction", "task"] as const;
export type SiteQuickAction = (typeof SITE_QUICK_ACTIONS)[number];

export function siteQuickDefaults(action: SiteQuickAction): {
  category: SiteQuickCategory;
  asTask: boolean;
  openCamera: boolean;
} {
  switch (action) {
    case "photo":
      return { category: "event", asTask: false, openCamera: true };
    case "obstruction":
      return { category: "obstruction", asTask: false, openCamera: false };
    case "task":
      return { category: "important", asTask: true, openCamera: false };
    default:
      return { category: "event", asTask: false, openCamera: false };
  }
}

const TITLE_MAX = 120;

/** Aufgabentitel aus der ersten Zeile des Eintrags, gekürzt an einer Wortgrenze. */
export function siteQuickTaskTitle(text: string, fallback: string): string {
  const first = text.trim().split(/\r?\n/)[0]?.trim() ?? "";
  if (!first) return fallback;
  if (first.length <= TITLE_MAX) return first;
  const cut = first.slice(0, TITLE_MAX);
  const space = cut.lastIndexOf(" ");
  return `${(space > 60 ? cut.slice(0, space) : cut).trimEnd()} …`;
}
