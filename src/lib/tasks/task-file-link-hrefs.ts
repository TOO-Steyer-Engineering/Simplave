import { hrefForItem } from "@/lib/work-collections/load-hub";
import type { TenantTaskFileLink } from "@/lib/tasks/tenant-task-file-links";

export function taskFileTargetQuery(driveId: string, path: string): string {
  return `driveId=${encodeURIComponent(driveId)}&path=${encodeURIComponent(path)}`;
}

/** Same-origin download URL for oCIS links; null when no file API is available. */
export function taskFileDownloadHref(link: TenantTaskFileLink): string | null {
  if (link.kind === "ocis" && link.driveId && link.path) {
    return `/api/files/download?${taskFileTargetQuery(link.driveId, link.path)}`;
  }
  return null;
}

/** Inline preview URL for oCIS; null when preview is not available via file API. */
export function taskFilePreviewHref(link: TenantTaskFileLink): string | null {
  const download = taskFileDownloadHref(link);
  if (!download) return null;
  return `${download}&inline=1`;
}

/** App page for project documents (navigation only, not for FilesPreviewDialog). */
export function taskFileProjectDocumentPageHref(link: TenantTaskFileLink): string | null {
  if (link.kind === "project_document" && link.projectDocumentId) {
    return hrefForItem("project_document", link.projectDocumentId);
  }
  return null;
}
