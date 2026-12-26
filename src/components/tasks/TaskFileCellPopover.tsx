"use client";

import { Folder, Loader2, Paperclip } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { DocumentAttachmentList } from "@/components/company/DocumentAttachmentList";
import { EditableCell } from "@/components/browse/editable-cell";
import { FilesBreadcrumb } from "@/components/files/FilesBreadcrumb";
import { FilesPreviewDialog } from "@/components/files/FilesPreviewDialog";
import type { FilesSpace } from "@/components/files/FilesSpaceList";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  formDialogContentClass,
  formDialogFooterClass,
} from "@/lib/ui/dialog-form-patterns";
import { useT } from "@/i18n/useT";
import Link from "next/link";
import type { FilesEntry } from "@/lib/files/ocis-webdav";
import {
  taskFileDownloadHref,
  taskFilePreviewHref,
  taskFileProjectDocumentPageHref,
  taskFileTargetQuery,
} from "@/lib/tasks/task-file-link-hrefs";
import { appToast } from "@/lib/ui/app-toast";
import type { TenantTaskStatusCatalogRow } from "@/lib/tasks/tenant-task-status-catalog";
import { useFilePreview } from "@/hooks/use-file-preview";
import { isActiveTenantTaskStatus } from "@/lib/tasks/tenant-tasks-types";
import {
  taskFileCellHasFiles,
  type TaskFileCellSummary,
  type TenantTaskFileLink,
} from "@/lib/tasks/tenant-task-file-links";
import type { TenantTaskFormInitial } from "@/lib/tasks/tenant-tasks-types";
import {
  addTaskFileLinkAction,
  listProjectDocumentsForTaskLink,
  reloadTaskFileSummary,
  removeTaskFileLinkAction,
} from "@/app/(main)/dashboard/tasks/_actions/task-file-links";
import {
  loadTaskViewPayload,
  removeTaskAttachment,
  replaceTaskAttachment,
  uploadTaskAttachment,
  uploadTaskAttachments,
} from "@/app/(main)/dashboard/tasks/_actions/task-attachments";
import { reportTaskAttachmentBatch, taskAttachmentsFormData } from "@/lib/tasks/task-attachment-batch";

type Props = {
  task: TenantTaskFormInitial;
  summary: TaskFileCellSummary;
  canMutate: boolean;
  onSummaryChange: (summary: TaskFileCellSummary) => void;
  fileLinkErrorMessage: (error: string) => string;
  statuses?: readonly TenantTaskStatusCatalogRow[];
  open?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
};

type FilesResult<T> = { ok: true; data: T } | { ok: false; code: string };

async function filesRequest<T>(input: string): Promise<FilesResult<T>> {
  try {
    const response = await fetch(input);
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const code = (payload as { error?: unknown } | null)?.error;
      return { ok: false, code: typeof code === "string" ? code : "unknown" };
    }
    return { ok: true, data: payload as T };
  } catch {
    return { ok: false, code: "ocis_unavailable" };
  }
}

function taskFileCellDisplay(
  summary: TaskFileCellSummary,
  t: (key: string, params?: Record<string, string | number>) => string,
) {
  if (!taskFileCellHasFiles(summary)) {
    return <span className="sr-only">{t("dashboard.tasks.table.files")}</span>;
  }
  return (
    <span className="inline-flex text-muted-foreground" title={t("dashboard.tasks.table.files")}>
      <Paperclip className="size-4" aria-hidden />
      <span className="sr-only">{t("dashboard.tasks.table.files")}</span>
    </span>
  );
}

const LISTABLE_SPACE_KINDS = new Set(["personal", "company", "shared"]);

export function TaskFileCellPopover({
  task,
  summary,
  canMutate,
  onSummaryChange,
  fileLinkErrorMessage,
  statuses,
  open: openProp,
  onOpen,
  onClose,
}: Props) {
  const t = useT();
  const { target, openFile, close } = useFilePreview();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (next) onOpen?.();
    else onClose?.();
    if (openProp === undefined) setUncontrolledOpen(next);
  };
  const [pending, startTransition] = useTransition();
  const attachmentLoadGen = useRef(0);
  const [attachmentPayload, setAttachmentPayload] = useState<Awaited<
    ReturnType<typeof loadTaskViewPayload>
  > | null>(null);

  const [filesPickerOpen, setFilesPickerOpen] = useState(false);
  const [spaces, setSpaces] = useState<FilesSpace[]>([]);
  const [space, setSpace] = useState<FilesSpace | null>(null);
  const [path, setPath] = useState("");
  const [entries, setEntries] = useState<FilesEntry[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);

  const [projectPickerOpen, setProjectPickerOpen] = useState(false);
  const [projectDocs, setProjectDocs] = useState<{ id: string; title: string }[]>([]);
  const [projectDocsLoading, setProjectDocsLoading] = useState(false);

  const display = taskFileCellDisplay(summary, t);
  const isActive = isActiveTenantTaskStatus(task.status, statuses);
  const showProjectPicker = task.linkedEntityType === "project" && Boolean(task.linkedEntityId);

  const refreshSummary = useCallback(() => {
    startTransition(async () => {
      const next = await reloadTaskFileSummary(task.id);
      if (next) onSummaryChange(next);
    });
  }, [onSummaryChange, task.id]);

  const reloadAttachments = useCallback(() => {
    const gen = ++attachmentLoadGen.current;
    startTransition(async () => {
      const res = await loadTaskViewPayload(task.id);
      if (gen !== attachmentLoadGen.current) return;
      setAttachmentPayload(res);
      const next = await reloadTaskFileSummary(task.id);
      if (gen !== attachmentLoadGen.current) return;
      if (next) onSummaryChange(next);
    });
  }, [onSummaryChange, task.id]);

  useEffect(() => {
    if (!open) {
      setAttachmentPayload(null);
      return;
    }
    reloadAttachments();
  }, [open, reloadAttachments]);

  useEffect(() => {
    if (!filesPickerOpen) return;
    void (async () => {
      const result = await filesRequest<{ spaces: FilesSpace[] }>("/api/files/spaces");
      if (!result.ok) {
        appToast.error(t("common.error"));
        return;
      }
      const listable = result.data.spaces.filter((item) => LISTABLE_SPACE_KINDS.has(item.kind));
      setSpaces(listable);
      setSpace(listable[0] ?? null);
      setPath("");
    })();
  }, [filesPickerOpen, t]);

  useEffect(() => {
    if (!filesPickerOpen || !space) return;
    setFilesLoading(true);
    void (async () => {
      const result = await filesRequest<{ entries: FilesEntry[] }>(
        `/api/files/list?${taskFileTargetQuery(space.id, path)}`,
      );
      setFilesLoading(false);
      if (!result.ok) {
        setEntries([]);
        return;
      }
      setEntries(result.data.entries);
    })();
  }, [filesPickerOpen, space, path]);

  useEffect(() => {
    if (!projectPickerOpen || !task.linkedEntityId) return;
    setProjectDocsLoading(true);
    void (async () => {
      const result = await listProjectDocumentsForTaskLink(task.linkedEntityId!);
      setProjectDocsLoading(false);
      if (!result.ok) {
        setProjectDocs([]);
        return;
      }
      setProjectDocs(result.documents);
    })();
  }, [projectPickerOpen, task.linkedEntityId]);

  const handleAddOcisLink = (entry: FilesEntry) => {
    if (!space || entry.isFolder) return;
    startTransition(async () => {
      const result = await addTaskFileLinkAction({
        tenantId: "",
        taskId: task.id,
        createdBy: "",
        kind: "ocis",
        driveId: space.id,
        path: entry.path,
        itemId: entry.itemId,
        displayName: entry.name,
        isFolder: false,
      });
      if (!result.ok) {
        appToast.error(fileLinkErrorMessage(result.error));
        return;
      }
      setFilesPickerOpen(false);
      refreshSummary();
      reloadAttachments();
    });
  };

  const handleAddProjectDocLink = (doc: { id: string; title: string }) => {
    startTransition(async () => {
      const result = await addTaskFileLinkAction({
        tenantId: "",
        taskId: task.id,
        createdBy: "",
        kind: "project_document",
        projectDocumentId: doc.id,
        displayName: doc.title,
      });
      if (!result.ok) {
        appToast.error(fileLinkErrorMessage(result.error));
        return;
      }
      setProjectPickerOpen(false);
      refreshSummary();
    });
  };

  const handleRemoveLink = (linkId: string) => {
    startTransition(async () => {
      const result = await removeTaskFileLinkAction(task.id, linkId);
      if (!result.ok) {
        appToast.error(fileLinkErrorMessage(result.error));
        return;
      }
      refreshSummary();
    });
  };

  const attachments = attachmentPayload?.ok ? attachmentPayload.data.attachments : [];
  const attachmentMeta = attachmentPayload?.ok ? attachmentPayload.data : null;

  return (
    <>
      <EditableCell
        open={open}
        onOpen={() => setOpen(true)}
        onClose={() => setOpen(false)}
        display={display}
        editor={
          <div className="flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3">
            {pending && !attachmentMeta ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {t("common.loading")}
              </div>
            ) : null}

              {attachmentMeta ? (
                <DocumentAttachmentList
                  layout="stack"
                  items={attachments}
                emptyLabel={t("common.noAttachments")}
                allowedCategories={attachmentMeta.allowedCategories}
                actions={
                  canMutate && isActive
                    ? {
                        documentType: "tenant_task",
                        documentId: task.id,
                        documentStatus: task.status,
                        allowedActions: attachmentMeta.allowedAttachmentActions,
                        onUpload: async (formData) => {
                          const result = await uploadTaskAttachment(formData);
                          if (result.success) reloadAttachments();
                          return result;
                        },
                        onUploadMany: async (files, category) => {
                          const result = await uploadTaskAttachments(
                            taskAttachmentsFormData(task.id, task.status, files, category),
                          );
                          if (result.uploaded > 0) reloadAttachments();
                          reportTaskAttachmentBatch(result, t);
                          return result;
                        },
                        onRemove: async (formData) => {
                          const result = await removeTaskAttachment(formData);
                          if (result.success) reloadAttachments();
                          return result;
                        },
                        onReplace: async (formData) => {
                          const result = await replaceTaskAttachment(formData);
                          if (result.success) reloadAttachments();
                          return result;
                        },
                      }
                    : undefined
                }
              />
            ) : null}

            {summary.links.length > 0 ? (
              <ul className="space-y-1 text-sm">
                {summary.links.map((link) => (
                  <li key={link.id} className="flex items-center justify-between gap-2">
                    {taskFileProjectDocumentPageHref(link) ? (
                      <Link
                        href={taskFileProjectDocumentPageHref(link)!}
                        className="ui-link truncate text-left"
                      >
                        {link.displayName}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="ui-link truncate text-left"
                        onClick={() => {
                          const previewHref = taskFilePreviewHref(link);
                          const downloadHref = taskFileDownloadHref(link);
                          if (!previewHref || !downloadHref) return;
                          openFile({
                            fileName: link.displayName,
                            previewHref,
                            downloadHref,
                          });
                        }}
                      >
                        {link.displayName}
                      </button>
                    )}
                    {canMutate && isActive ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 shrink-0 px-2 text-xs"
                        onClick={() => handleRemoveLink(link.id)}
                      >
                        {t("dashboard.tasks.unlinkFile")}
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}

            {canMutate && isActive ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setFilesPickerOpen(true)}
                >
                  {t("dashboard.tasks.pickFromFiles")}
                </Button>
                {showProjectPicker ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setProjectPickerOpen(true)}
                  >
                    {t("dashboard.tasks.pickProjectDocument")}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        }
      />

      <Dialog open={filesPickerOpen} onOpenChange={setFilesPickerOpen}>
        <DialogContent className={formDialogContentClass} showFullscreenButton={false}>
          <DialogHeader className="shrink-0">
            <DialogTitle>{t("dashboard.tasks.pickFromFiles")}</DialogTitle>
          </DialogHeader>
          <ModalDialogBody variant="form" className="gap-3">
            {spaces.length > 1 ? (
              <div className="flex flex-wrap gap-2">
                {spaces.map((item) => (
                  <Button
                    key={item.id}
                    type="button"
                    size="sm"
                    variant={space?.id === item.id ? "default" : "outline"}
                    onClick={() => {
                      setSpace(item);
                      setPath("");
                    }}
                  >
                    {item.name}
                  </Button>
                ))}
              </div>
            ) : null}
            {space ? (
              <FilesBreadcrumb
                rootLabel={space.name}
                path={path}
                onNavigate={setPath}
              />
            ) : null}
            {filesLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {t("common.loading")}
              </div>
            ) : (
              <ul className="max-h-64 space-y-1 overflow-y-auto text-sm">
                {entries.map((entry) => (
                  <li key={entry.path}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-muted"
                      onClick={() => {
                        if (entry.isFolder) {
                          setPath(entry.path);
                          return;
                        }
                        handleAddOcisLink(entry);
                      }}
                    >
                      {entry.isFolder ? (
                        <Folder className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      ) : null}
                      <span className="truncate">{entry.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </ModalDialogBody>
          <DialogFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" size="sm" onClick={() => setFilesPickerOpen(false)}>
              {t("common.cancel")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={projectPickerOpen} onOpenChange={setProjectPickerOpen}>
        <DialogContent className={formDialogContentClass} showFullscreenButton={false}>
          <DialogHeader className="shrink-0">
            <DialogTitle>{t("dashboard.tasks.pickProjectDocument")}</DialogTitle>
          </DialogHeader>
          <ModalDialogBody variant="form">
            {projectDocsLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {t("common.loading")}
              </div>
            ) : (
              <ul className="max-h-64 space-y-1 overflow-y-auto text-sm">
                {projectDocs.map((doc) => (
                  <li key={doc.id}>
                    <button
                      type="button"
                      className="w-full rounded-md px-2 py-1.5 text-left hover:bg-muted"
                      onClick={() => handleAddProjectDocLink(doc)}
                    >
                      {doc.title}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </ModalDialogBody>
          <DialogFooter className={formDialogFooterClass}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setProjectPickerOpen(false)}
            >
              {t("common.cancel")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FilesPreviewDialog
        fileName={target?.fileName ?? null}
        sizeBytes={target?.sizeBytes}
        previewHref={target?.previewHref ?? ""}
        downloadHref={target?.downloadHref ?? ""}
        onClose={close}
      />
    </>
  );
}
