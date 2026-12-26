/**
 * Formaterkennung des Office-Moduls: MIME + Dateiname → Editor-Art.
 * Rein, ohne I/O — für Tests und Client/Server gleich.
 */

export type OfficeKind =
  | "pdf"
  | "docx"
  | "doc"
  | "xlsx"
  | "xls"
  | "pptx"
  | "ppt"
  | "image"
  | "text"
  | "csv"
  | "markdown"
  | "unknown";

const MIME_TO_KIND: Record<string, OfficeKind> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.ms-powerpoint": "ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "text/plain": "text",
  "text/csv": "csv",
  "text/markdown": "markdown",
  "text/x-markdown": "markdown",
  "image/jpeg": "image",
  "image/jpg": "image",
  "image/png": "image",
  "image/gif": "image",
  "image/webp": "image",
  "image/svg+xml": "image",
  "image/heic": "image",
  "image/heif": "image",
};

const EXT_TO_KIND: Record<string, OfficeKind> = {
  pdf: "pdf",
  doc: "doc",
  docx: "docx",
  xls: "xls",
  xlsx: "xlsx",
  csv: "csv",
  ppt: "ppt",
  pptx: "pptx",
  txt: "text",
  md: "markdown",
  markdown: "markdown",
  jpg: "image",
  jpeg: "image",
  png: "image",
  gif: "image",
  webp: "image",
  svg: "image",
  heic: "image",
  heif: "image",
};

export function extensionFromFileName(fileName: string | null | undefined): string {
  if (!fileName) return "";
  const trimmed = fileName.trim();
  const q = trimmed.split("?")[0] ?? trimmed;
  const base = q.split("/").pop() ?? q;
  const dot = base.lastIndexOf(".");
  if (dot <= 0 || dot === base.length - 1) return "";
  return base.slice(dot + 1).toLowerCase();
}

export function resolveOfficeKind(input: {
  mimeType?: string | null;
  fileName?: string | null;
}): OfficeKind {
  const mime = (input.mimeType ?? "").trim().toLowerCase().split(";")[0]?.trim() ?? "";
  if (mime && MIME_TO_KIND[mime]) return MIME_TO_KIND[mime];
  const ext = extensionFromFileName(input.fileName);
  if (ext && EXT_TO_KIND[ext]) return EXT_TO_KIND[ext];
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("text/")) return "text";
  return "unknown";
}

/** Alles, was das Office-Workspace sinnvoll öffnen kann (nicht nur herunterladen). */
export function isOfficeOpenable(input: {
  mimeType?: string | null;
  fileName?: string | null;
}): boolean {
  return resolveOfficeKind(input) !== "unknown" || Boolean(input.fileName || input.mimeType);
}

export function isOfficeEditable(kind: OfficeKind): boolean {
  return (
    kind === "docx" ||
    kind === "doc" ||
    kind === "xlsx" ||
    kind === "xls" ||
    kind === "csv" ||
    kind === "pptx" ||
    kind === "ppt" ||
    kind === "text" ||
    kind === "markdown"
  );
}

export function mimeForOfficeKind(kind: OfficeKind, fallback?: string | null): string {
  switch (kind) {
    case "docx":
    case "doc":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case "xlsx":
    case "xls":
      return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    case "csv":
      return "text/csv";
    case "pptx":
    case "ppt":
      return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    case "pdf":
      return "application/pdf";
    case "markdown":
    case "text":
      return "text/markdown";
    case "image":
      return fallback && fallback.startsWith("image/") ? fallback : "image/png";
    default:
      return fallback || "application/octet-stream";
  }
}

export function officeKindLabelKey(kind: OfficeKind): string {
  switch (kind) {
    case "pdf":
      return "office.kind.pdf";
    case "docx":
    case "doc":
      return "office.kind.word";
    case "xlsx":
    case "xls":
    case "csv":
      return "office.kind.excel";
    case "pptx":
    case "ppt":
      return "office.kind.powerpoint";
    case "image":
      return "office.kind.image";
    case "markdown":
      return "office.kind.markdown";
    case "text":
      return "office.kind.text";
    default:
      return "office.kind.file";
  }
}
