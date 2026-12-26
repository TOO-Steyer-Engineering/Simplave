import { Routes } from "@/lib/routes";

export type CollectionFileRef = { driveId: string; path: string };

export function encodeCollectionFileItemId(ref: CollectionFileRef): string {
  return JSON.stringify({ d: ref.driveId, p: ref.path });
}

export function decodeCollectionFileItemId(itemId: string): CollectionFileRef | null {
  try {
    const parsed = JSON.parse(itemId) as { d?: unknown; p?: unknown };
    if (typeof parsed.d === "string" && parsed.d.length > 0 && typeof parsed.p === "string") {
      return { driveId: parsed.d, path: parsed.p };
    }
  } catch {
    return null;
  }
  return null;
}

export function collectionFileHref(ref: CollectionFileRef): string {
  const params = new URLSearchParams();
  params.set("driveId", ref.driveId);
  params.set("path", ref.path);
  return `${Routes.files.root}?${params.toString()}`;
}

export function collectionFileLabel(path: string): string {
  const name = path.split("/").filter(Boolean).pop();
  return name?.trim() || path || "?";
}
