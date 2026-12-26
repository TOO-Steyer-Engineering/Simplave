import {
  FilesPathError,
  joinRelativePath,
  normalizeRelativePath,
  parentPathOf,
} from "@/lib/files/ocis-paths";

export type EntryPatchMode =
  | { kind: "rename"; name: string }
  | { kind: "move"; targetFolder: string };

function stringOf(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function parseEntryPatchMode(body: Record<string, unknown>): EntryPatchMode {
  const newName = stringOf(body.newName).trim();
  const hasTargetFolder = Object.prototype.hasOwnProperty.call(body, "targetFolder");
  const targetFolderRaw = body.targetFolder;
  const hasMove = hasTargetFolder && typeof targetFolderRaw === "string";
  const hasRename = newName !== "";

  if (hasRename === hasMove) throw new FilesPathError("invalid_path");
  if (hasRename) return { kind: "rename", name: newName };
  return { kind: "move", targetFolder: normalizeRelativePath(targetFolderRaw as string) };
}

export function entryNameOf(relativePath: string): string {
  const path = normalizeRelativePath(relativePath);
  const index = path.lastIndexOf("/");
  return index === -1 ? path : path.slice(index + 1);
}

export function destinationPathForRename(fromPath: string, newName: string): string {
  return joinRelativePath(parentPathOf(fromPath), newName);
}

export function destinationPathForMove(fromPath: string, targetFolder: string): string {
  return joinRelativePath(normalizeRelativePath(targetFolder), entryNameOf(fromPath));
}
