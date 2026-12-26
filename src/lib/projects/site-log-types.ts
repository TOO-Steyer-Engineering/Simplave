/**
 * Infer plan file kind from MIME type and extension.
 */
export type PlanFileKind = "image" | "pdf" | "dwg" | "dgn";

const DWG_EXTENSIONS = new Set(["dwg", "dxf"]);
const DGN_EXTENSIONS = new Set(["dgn"]);

export function inferPlanFileKind(fileName: string, mimeType: string): PlanFileKind {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType === "application/pdf") return "pdf";
  if (DWG_EXTENSIONS.has(ext) || mimeType.includes("dwg") || mimeType === "application/acad") {
    return "dwg";
  }
  if (DGN_EXTENSIONS.has(ext) || mimeType.includes("dgn")) return "dgn";
  if (ext === "pdf") return "pdf";
  return "image";
}

export const PLAN_UPLOAD_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/acad",
  "image/vnd.dwg",
  "application/vnd.dwg",
  "application/dgn",
  "application/octet-stream",
] as const;

export const SITE_LOG_ATTACHMENT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "text/plain",
] as const;

export function isRenderablePlanKind(kind: PlanFileKind): boolean {
  return kind === "image" || kind === "pdf";
}

export type SiteLogEntryCategory =
  | "event"
  | "obstruction"
  | "important"
  | "photo_note"
  | "weather"
  | "meeting";

export const SITE_LOG_ENTRY_CATEGORIES: SiteLogEntryCategory[] = [
  "event",
  "obstruction",
  "important",
  "photo_note",
  "meeting",
];

/** Kategorien in der Schnell-Erfassung (ohne veraltetes „Wetter“). */
export const SITE_LOG_QUICK_CAPTURE_CATEGORIES = SITE_LOG_ENTRY_CATEGORIES;

/** Alle Kategorien inkl. Legacy „weather“ (Bearbeitung / Anzeige). */
export const SITE_LOG_ENTRY_CATEGORY_OPTIONS: SiteLogEntryCategory[] = [
  ...SITE_LOG_ENTRY_CATEGORIES,
  "weather",
];
