/**
 * Welche Dateien der Explorer inline zeigen kann -- und welche nur zum
 * Herunterladen taugen.
 *
 * Bilder, PDF und einfacher Text laufen über die Download-Route mit
 * `inline=1`. Office (Word/Excel/PowerPoint) lädt der Dialog als Bytes in
 * die Office-Fläche — bis `OFFICE_MAX_BYTES` (25 MB). Markdown zählt zum
 * Text. HTML gehört nie dazu: die Download-Route klemmt fremde Typen auf
 * `octet-stream` und liefert HTML nie als `inline`.
 */
export type FilesPreviewKind = "image" | "pdf" | "text" | "office" | "none";

const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp"]);
const TEXT_EXT = new Set(["txt", "csv", "md", "log"]);
const OFFICE_EXT = new Set(["doc", "docx", "xls", "xlsx", "ppt", "pptx"]);

/** Typen, die `GET /api/files/download?inline=1` als `inline` ausliefern darf. */
export const FILES_INLINE_CONTENT_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "text/plain",
  "text/csv",
  "text/markdown",
  "text/x-markdown",
]);

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return "";
  return name.slice(dot + 1).toLowerCase();
}

export function filesPreviewKind(name: string): FilesPreviewKind {
  const ext = extensionOf(name);
  if (IMAGE_EXT.has(ext)) return "image";
  if (ext === "pdf") return "pdf";
  if (TEXT_EXT.has(ext)) return "text";
  if (OFFICE_EXT.has(ext)) return "office";
  return "none";
}

export function shouldOpenFilePreview(fileName: string): boolean {
  return filesPreviewKind(fileName) !== "none";
}
