/**
 * Leere Office-/Markdown-Datei im Dateiablage-Ordner anlegen (oCIS-Upload).
 */
import {
  createBlankMarkdown,
  createBlankSheet,
  createBlankSlides,
  createBlankWord,
  type BlankOfficeFile,
} from "@/lib/office/blank-files";
import { uploadFile, type FilesUploadTarget } from "@/lib/files/upload-client";

export const FILES_CREATE_OFFICE_KINDS = ["word", "sheet", "slides", "markdown"] as const;
export type FilesCreateOfficeKind = (typeof FILES_CREATE_OFFICE_KINDS)[number];

export async function blankFileForKind(kind: FilesCreateOfficeKind): Promise<BlankOfficeFile> {
  switch (kind) {
    case "word":
      return createBlankWord();
    case "sheet":
      return createBlankSheet();
    case "slides":
      return createBlankSlides();
    case "markdown":
      return createBlankMarkdown();
  }
}

/** Eindeutiger Name, falls „Dokument.docx“ schon existiert — Zeitstempel-Suffix. */
export function uniqueBlankFileName(baseName: string, existingNames: readonly string[]): string {
  const lower = new Set(existingNames.map((n) => n.toLowerCase()));
  if (!lower.has(baseName.toLowerCase())) return baseName;
  const dot = baseName.lastIndexOf(".");
  const stem = dot > 0 ? baseName.slice(0, dot) : baseName;
  const ext = dot > 0 ? baseName.slice(dot) : "";
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return `${stem}-${stamp}${ext}`;
}

export async function createOfficeFileInFolder(
  kind: FilesCreateOfficeKind,
  target: FilesUploadTarget,
  options?: { existingNames?: readonly string[] },
): Promise<{ fileName: string }> {
  const blank = await blankFileForKind(kind);
  const fileName = uniqueBlankFileName(blank.fileName, options?.existingNames ?? []);
  const file = new File([blank.bytes], fileName, { type: blank.mimeType });
  await uploadFile(file, target, { onProgress: () => undefined });
  return { fileName };
}
