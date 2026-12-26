import { shouldOpenFilePreview } from "@/lib/files/preview-kind";
import type { FilePreviewTarget } from "@/lib/files/open-named-file";
import { taskFileTargetQuery } from "@/lib/tasks/task-file-link-hrefs";
import { decodeCollectionFileItemId } from "@/lib/work-collections/file-item-id";
import type { HubItem } from "@/lib/work-collections/hub-grouping";

export function hubItemOpensPreview(item: Pick<HubItem, "itemType" | "itemId" | "label">): boolean {
  if (item.itemType === "note") return true;
  if (item.itemType !== "file" || !shouldOpenFilePreview(item.label)) return false;
  return decodeCollectionFileItemId(item.itemId) !== null;
}

export function hubFilePreviewTarget(item: HubItem): FilePreviewTarget | null {
  if (item.itemType !== "file") return null;
  const ref = decodeCollectionFileItemId(item.itemId);
  if (!ref) return null;
  const query = taskFileTargetQuery(ref.driveId, ref.path);
  return {
    fileName: item.label,
    previewHref: `/api/files/download?${query}&inline=1`,
    downloadHref: `/api/files/download?${query}`,
    openPageHref: item.href,
  };
}
