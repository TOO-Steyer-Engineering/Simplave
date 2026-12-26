import type { SiteLogEntryCategory } from "./site-log-types";

export const CAPTURE_LINES_PER_SECTION = 3;

export type CaptureSectionLabels = Record<SiteLogEntryCategory, string>;

function emptySectionLines(): string {
  return Array(CAPTURE_LINES_PER_SECTION).fill("").join("\n");
}

/** Einzelner Kategorie-Block: „Label:“ + Inhalt (Standard: 3 Leerzeilen). */
export function buildCategoryBlock(
  category: SiteLogEntryCategory,
  labels: CaptureSectionLabels,
  content?: string
): string {
  const body = content !== undefined && content !== "" ? content : emptySectionLines();
  return `${labels[category]}:\n${body}`;
}

/** Baut den Eingabetext aus gewählten Kategorien — jede mit „Label:“. */
export function buildCaptureText(
  categories: SiteLogEntryCategory[],
  labels: CaptureSectionLabels,
  sectionContents: Partial<Record<SiteLogEntryCategory, string>> = {}
): string {
  if (categories.length === 0) return "";
  return categories
    .map((cat) => buildCategoryBlock(cat, labels, sectionContents[cat]))
    .join("\n\n");
}

/** Hängt einen neuen Kategorie-Block an bestehenden Text an. */
export function appendCategoryBlock(
  currentText: string,
  category: SiteLogEntryCategory,
  labels: CaptureSectionLabels,
  content?: string
): string {
  const block = buildCategoryBlock(category, labels, content);
  const trimmed = currentText.trimEnd();
  return trimmed ? `${trimmed}\n\n${block}` : block;
}

function stripSectionMarker(
  text: string,
  category: SiteLogEntryCategory,
  labels: CaptureSectionLabels
): string {
  const marker = `${labels[category]}:`;
  if (text.startsWith(marker)) {
    return text.slice(marker.length).replace(/^\n/, "");
  }
  return text;
}

/** Liest Kategorie-Abschnitte aus dem Eingabetext (Reihenfolge wie `categories`). */
export function parseCaptureText(
  text: string,
  categories: SiteLogEntryCategory[],
  labels: CaptureSectionLabels
): Partial<Record<SiteLogEntryCategory, string>> {
  if (categories.length === 0) return {};

  if (categories.length === 1) {
    return {
      [categories[0]]: stripSectionMarker(text, categories[0], labels),
    };
  }

  const result: Partial<Record<SiteLogEntryCategory, string>> = {};
  let remaining = text;

  for (let i = categories.length - 1; i >= 0; i--) {
    const cat = categories[i];
    const marker = `${labels[cat]}:`;
    const idx = remaining.lastIndexOf(marker);
    if (idx >= 0) {
      const after = remaining.slice(idx + marker.length).replace(/^\n/, "");
      result[cat] = after;
      remaining = remaining.slice(0, idx).replace(/\n+$/, "");
    } else {
      result[cat] = "";
    }
  }

  return result;
}

export function captureTextHasContent(
  text: string,
  categories: SiteLogEntryCategory[],
  labels: CaptureSectionLabels
): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const sections = parseCaptureText(text, categories, labels);
  return Object.values(sections).some((section) => section?.trim());
}
