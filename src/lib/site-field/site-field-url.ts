import { Routes } from "@/lib/routes";

/** Untere Leiste: Heute, Tagebuch, (Plus), Aufgaben, Unterlagen. Rest im Mehr-Menü. */
export const SITE_FIELD_SECTIONS = [
  "today",
  "diary",
  "tasks",
  "files",
  "plans",
  "handovers",
  "reports",
  "wiki",
] as const;

export type SiteFieldSection = (typeof SITE_FIELD_SECTIONS)[number];

/** Ältere Links: Stempeln liegt jetzt auf Heute, Maßnahmen sind Aufgaben. */
const LEGACY_SECTIONS: Record<string, SiteFieldSection> = {
  punch: "today",
  measures: "tasks",
};

export function parseSiteFieldSection(value: string | undefined): SiteFieldSection {
  if (value && (SITE_FIELD_SECTIONS as readonly string[]).includes(value)) {
    return value as SiteFieldSection;
  }
  if (value && LEGACY_SECTIONS[value]) return LEGACY_SECTIONS[value];
  return "today";
}

/** Pläne liegen unter Unterlagen: die Leiste markiert dann „Unterlagen“. */
export function siteFieldNavSection(section: SiteFieldSection): SiteFieldSection {
  return section === "plans" ? "files" : section;
}

export function siteFieldHref(
  projectId: string | null,
  section: SiteFieldSection = "today",
): string {
  if (!projectId) return Routes.site;
  const params = new URLSearchParams({ project: projectId, section });
  return `${Routes.site}?${params.toString()}`;
}
