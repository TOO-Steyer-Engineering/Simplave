import { destinationPathForMove } from "@/lib/files/entry-patch";
import { FilesPathError, normalizeRelativePath } from "@/lib/files/ocis-paths";

export const FILES_ENTRY_DRAG_MIME = "application/x-easyerp-files-entry";

export type FilesEntryDragPayload = { path: string; isFolder: boolean };

export function serializeFilesEntryDrag(payload: FilesEntryDragPayload): string {
  return JSON.stringify({
    path: normalizeRelativePath(payload.path),
    isFolder: payload.isFolder,
  });
}

export function parseFilesEntryDrag(raw: string | undefined | null): FilesEntryDragPayload | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { path?: unknown; isFolder?: unknown };
    if (typeof value.path !== "string" || typeof value.isFolder !== "boolean") return null;
    return { path: normalizeRelativePath(value.path), isFolder: value.isFolder };
  } catch {
    return null;
  }
}

/** Gleiche Sprache wie `FilesDropZone` fuer Ordner- und Breadcrumb-Ziele. */
export const FILES_DROP_TARGET_HIGHLIGHT_CLASS =
  "border-2 border-dashed border-[var(--theme-brand-primary)] bg-[var(--theme-selected-bg)]/80";

function dragTypesIncludeOsFiles(types: readonly string[]): boolean {
  return Array.from(types).includes("Files");
}

export function isAcceptedFilesDropTarget(
  event: { dataTransfer: DataTransfer | null },
  targetFolder: string,
): boolean {
  const transfer = event.dataTransfer;
  if (!transfer) return false;
  const types = transfer.types;
  if (!types) return false;
  const typeList = Array.from(types);
  if (dragTypesIncludeOsFiles(typeList)) return true;
  if (!typeList.includes(FILES_ENTRY_DRAG_MIME)) return false;
  const payload = parseFilesEntryDrag(transfer.getData(FILES_ENTRY_DRAG_MIME));
  if (!payload) return false;
  return !isInvalidInternalMove(payload.path, targetFolder);
}

export function isInvalidInternalMove(fromPath: string, targetFolder: string): boolean {
  try {
    const from = normalizeRelativePath(fromPath);
    const dest = destinationPathForMove(from, targetFolder);
    return dest === from || dest.startsWith(`${from}/`);
  } catch (error) {
    if (error instanceof FilesPathError) return true;
    throw error;
  }
}
