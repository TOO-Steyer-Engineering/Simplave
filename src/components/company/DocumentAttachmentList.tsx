"use client";

import { Button } from "@/components/ui/button";
import { useRef, useState } from "react";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { AttachmentFileActionsLinks } from "@/components/documents/AttachmentFileActionsLinks";
import { FilesPreviewDialog } from "@/components/files/FilesPreviewDialog";
import { attachmentSameOriginFileHref } from "@/lib/documents/attachment-file-actions";
import { useFilePreview } from "@/hooks/use-file-preview";
import type { AttachmentViewModel, AttachmentAvailabilityStatus } from "@/lib/documents/attachment-types";
import type { AttachmentActionKind } from "@/lib/documents/attachment-action-types";
import type { AttachmentCategoryCode, AttachmentRequirementEvaluation } from "@/lib/documents/attachment-category-types";
import { uploadFilesSequentially } from "@/lib/documents/upload-files-sequentially";

const STATUS_STYLES: Record<AttachmentAvailabilityStatus, { label: string; className: string }> = {
  available: { label: "✓", className: "text-[var(--status-ok-fg)]" },
  missing_object: { label: "⚠", className: "text-[var(--status-warn-fg)]" },
  invalid_reference: { label: "✗", className: "text-[var(--status-bad-fg)]" },
  access_denied: { label: "🔒", className: "text-[var(--status-bad-fg)]" },
  unresolved: { label: "–", className: "text-[var(--shell-text-muted)]" },
};

function formatBytes(bytes: number | null): string {
  if (bytes === null || bytes === 0) return "–";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type AttachmentActionConfig = {
  documentType: string;
  documentId: string;
  documentStatus: string;
  allowedActions: AttachmentActionKind[];
  onUpload?: (formData: FormData) => Promise<unknown>;
  onUploadMany?: (files: File[], category?: string) => Promise<unknown>;
  onRemove?: (formData: FormData) => Promise<unknown>;
  onReplace?: (formData: FormData) => Promise<unknown>;
};

export type DocumentAttachmentListProps = {
  items: AttachmentViewModel[];
  emptyLabel?: string;
  /** `stack`: Name ist der Öffnen-Link, Entfernen daneben — für Peek/Popover. */
  layout?: "table" | "stack";
  statusLabels?: Partial<Record<AttachmentAvailabilityStatus, string>>;
  actions?: AttachmentActionConfig;
  allowedCategories?: AttachmentCategoryCode[];
  requirementEvaluations?: AttachmentRequirementEvaluation[];
  labels?: {
    upload?: string;
    remove?: string;
    replace?: string;
    preview?: string;
    download?: string;
    uploading?: string;
    removing?: string;
    replacing?: string;
    readOnlyHint?: string;
    file?: string;
    type?: string;
    size?: string;
    status?: string;
    date?: string;
    category?: string;
    categorySelect?: string;
    requirementMissing?: string;
    requirementSatisfied?: string;
    requirementExcess?: string;
    categoryLabels?: Partial<Record<AttachmentCategoryCode, string>>;
    requirementLabels?: Record<string, string>;
  };
};

export function DocumentAttachmentList({
  items,
  emptyLabel = "No attachments",
  layout = "table",
  statusLabels,
  actions,
  allowedCategories,
  requirementEvaluations,
  labels,
}: DocumentAttachmentListProps) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceFileInputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const { target, openFile, close } = useFilePreview();

  const canUpload =
    Boolean(actions?.allowedActions.includes("upload")) &&
    Boolean(actions?.onUpload || actions?.onUploadMany);
  const canRemove = actions?.allowedActions.includes("remove") && actions.onRemove;
  const canReplace = actions?.allowedActions.includes("replace") && actions.onReplace;
  const isReadOnly = actions && actions.allowedActions.length === 0;
  const showCategorySelector = allowedCategories && allowedCategories.length > 1;

  function getStatusDisplay(status: AttachmentAvailabilityStatus) {
    const style = STATUS_STYLES[status];
    const label = statusLabels?.[status] ?? style.label;
    return <span className={style.className}>{label}</span>;
  }

  function getCategoryLabel(cat: AttachmentCategoryCode | null): string {
    if (!cat) return "–";
    return labels?.categoryLabels?.[cat] ?? t(`common.attachmentCategories.${cat}`);
  }

  function buildUploadFormData(file: File) {
    if (!actions) return null;
    const fd = new FormData();
    fd.set("documentType", actions.documentType);
    fd.set("documentId", actions.documentId);
    fd.set("documentStatus", actions.documentStatus);
    fd.set("file", file);
    fd.set("label", file.name);
    if (selectedCategory) fd.set("category", selectedCategory);
    return fd;
  }

  function mutationFromUnknown(result: unknown): { success: boolean; error: string | null } {
    if (result && typeof result === "object" && "success" in result) {
      const success = Boolean((result as { success: unknown }).success);
      const error =
        "error" in result && (result as { error: unknown }).error != null
          ? String((result as { error: unknown }).error)
          : "failed";
      return { success, error: success ? null : error };
    }
    return { success: true, error: null };
  }

  async function handleFiles(files: File[]) {
    if (!actions || files.length === 0) return;
    setPending("uploading");
    if (actions.onUploadMany) {
      await actions.onUploadMany(files, selectedCategory || undefined);
    } else if (actions.onUpload) {
      await uploadFilesSequentially(files, async (file) => {
        const fd = buildUploadFormData(file);
        if (!fd) return { success: false, error: "missing_fields" };
        return mutationFromUnknown(await actions.onUpload?.(fd));
      });
    }
    setPending(null);
  }

  async function handleRemove(attachmentId: string) {
    if (!actions?.onRemove) return;
    setPending(`removing-${attachmentId}`);
    const fd = new FormData();
    fd.set("documentType", actions.documentType);
    fd.set("documentId", actions.documentId);
    fd.set("documentStatus", actions.documentStatus);
    fd.set("attachmentId", attachmentId);
    await actions.onRemove(fd);
    setPending(null);
  }

  async function handleReplace(attachmentId: string, file: File) {
    if (!actions?.onReplace) return;
    setPending(`replacing-${attachmentId}`);
    const fd = new FormData();
    fd.set("documentType", actions.documentType);
    fd.set("documentId", actions.documentId);
    fd.set("documentStatus", actions.documentStatus);
    fd.set("attachmentId", attachmentId);
    fd.set("file", file);
    fd.set("label", file.name);
    if (selectedCategory) fd.set("category", selectedCategory);
    await actions.onReplace(fd);
    setPending(null);
    setReplaceTarget(null);
  }

  const missingReqs = requirementEvaluations?.filter((r) => r.status === "missing") ?? [];
  const excessReqs = requirementEvaluations?.filter((r) => r.status === "excess") ?? [];
  const isStack = layout === "stack";

  function openItem(item: AttachmentViewModel) {
    const name = item.label ?? item.fileName;
    const previewHref = attachmentSameOriginFileHref(item.id);
    const downloadHref = item.downloadUrl || previewHref;
    openFile({
      fileName: item.fileName || name,
      sizeBytes: item.sizeBytes ?? undefined,
      previewHref,
      downloadHref,
    });
  }

  return (
    <div className="space-y-4">
      {missingReqs.length > 0 && (
        <div className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-3 space-y-1">
          {missingReqs.map((r) => (
            <p key={r.requirementCode} className="text-sm text-[var(--status-warn-fg)]">
              ⚠ {labels?.requirementLabels?.[r.requirementCode] ?? labels?.requirementMissing ?? "Pflichtanlage fehlt"}: {getCategoryLabel(r.category)}
            </p>
          ))}
        </div>
      )}

      {excessReqs.length > 0 && (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-3 space-y-1">
          {excessReqs.map((r) => (
            <p key={r.requirementCode} className="text-sm text-[var(--status-bad-fg)]">
              ✗ {labels?.requirementExcess ?? "Zu viele Anlagen"}: {getCategoryLabel(r.category)}
            </p>
          ))}
        </div>
      )}

      {canUpload && (
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              const list = e.target.files;
              if (list && list.length > 0) void handleFiles(Array.from(list));
              e.target.value = "";
            }}
          />
          {showCategorySelector && (
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-8 rounded-[5px] border border-input bg-white px-2 text-base md:text-sm dark:bg-input/30"
            >
              <option value="">{labels?.categorySelect ?? "Kategorie wählen…"}</option>
              {allowedCategories.map((cat) => (
                <option key={cat} value={cat}>{getCategoryLabel(cat)}</option>
              ))}
            </select>
          )}
          <Button
            type="button"
            variant="default"
            disabled={pending === "uploading"}
            onClick={() => fileInputRef.current?.click()}
          >
            {pending === "uploading"
              ? (labels?.uploading ?? "Wird hochgeladen…")
              : (labels?.upload ?? "Anhang hochladen")}
          </Button>
          {isReadOnly && (
            <span className="text-xs text-[var(--shell-text-muted)]">{labels?.readOnlyHint ?? "Nur Lesezugriff"}</span>
          )}
        </div>
      )}

      {!canUpload && isReadOnly && (
        <p className="text-xs text-[var(--shell-text-muted)]">{labels?.readOnlyHint ?? "Anhänge sind in diesem Status gesperrt."}</p>
      )}

      {items.length === 0 ? (
        <div className="ui-section p-4">
          <p className="text-sm text-[var(--shell-text-muted)]">{emptyLabel}</p>
        </div>
      ) : isStack ? (
        <ul className="space-y-2">
          {items.map((item) => {
            const name = item.label ?? item.fileName;
            return (
              <li key={item.id} className="flex min-w-0 items-center justify-between gap-3 text-sm">
                <button
                  type="button"
                  onClick={() => openItem(item)}
                  className="ui-link min-w-0 truncate font-medium text-left"
                >
                  {name}
                </button>
                {canRemove ? (
                  <button
                    type="button"
                    disabled={pending === `removing-${item.id}`}
                    onClick={() => handleRemove(item.id)}
                    className="shrink-0 text-xs text-[var(--status-bad-fg)] hover:underline disabled:opacity-50"
                  >
                    {pending === `removing-${item.id}`
                      ? (labels?.removing ?? "Wird entfernt…")
                      : (labels?.remove ?? "Entfernen")}
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="ui-section overflow-hidden">
          <input
            ref={replaceFileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f && replaceTarget) handleReplace(replaceTarget, f);
              e.target.value = "";
            }}
          />
          <table className="w-full text-sm">
            <thead className="bg-[var(--color-neutral-100)] text-left">
              <tr>
                <th className="px-4 py-2 font-medium">{labels?.file ?? "Datei"}</th>
                <th className="px-4 py-2 font-medium">{labels?.category ?? "Kategorie"}</th>
                <th className="px-4 py-2 font-medium">{labels?.type ?? "Typ"}</th>
                <th className="px-4 py-2 font-medium">{labels?.size ?? "Größe"}</th>
                <th className="px-4 py-2 font-medium">{labels?.status ?? "Status"}</th>
                <th className="px-4 py-2 font-medium">{labels?.date ?? "Datum"}</th>
                <th className="px-4 py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--shell-border-subtle)]">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800">
                  <td className="px-4 py-2 font-medium">
                    {item.label ?? item.fileName}
                    {item.isRequiredCandidate && (
                      <span className="ml-1.5 inline-block rounded bg-[var(--theme-badge-soft-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-[var(--theme-badge-soft-text)]">
                        {labels?.requirementSatisfied ?? "Pflicht"}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-[var(--shell-text-muted)]">
                    <span className="inline-block rounded bg-[var(--color-neutral-100)] px-2 py-0.5 text-xs">
                      {getCategoryLabel(item.category)}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-[var(--shell-text-muted)]">{item.mimeType ?? "–"}</td>
                  <td className="px-4 py-2 text-[var(--shell-text-muted)]">{formatBytes(item.sizeBytes)}</td>
                  <td className="px-4 py-2">{getStatusDisplay(item.availabilityStatus)}</td>
                  <td className="px-4 py-2 text-[var(--shell-text-muted)]">
                    {item.uploadedAt ? fmt.date(item.uploadedAt) : "–"}
                  </td>
                  <td className="px-4 py-2 text-right space-x-2">
                    <AttachmentFileActionsLinks
                      attachmentId={item.id}
                      downloadUrl={item.downloadUrl}
                      previewUrl={item.previewUrl}
                      fileName={item.fileName}
                      mimeType={item.mimeType}
                      downloadLabel={labels?.download ?? "Download"}
                      previewLabel={labels?.preview ?? "Vorschau"}
                      onPreview={() => openItem(item)}
                      className="inline-flex flex-wrap items-center justify-end gap-x-2 gap-y-1"
                      linkClassName="ui-link text-xs"
                    />
                    {canReplace && (
                      <button
                        type="button"
                        disabled={pending === `replacing-${item.id}`}
                        onClick={() => {
                          setReplaceTarget(item.id);
                          replaceFileInputRef.current?.click();
                        }}
                        className="text-[var(--status-warn-fg)] hover:underline text-xs disabled:opacity-50"
                      >
                        {pending === `replacing-${item.id}`
                          ? (labels?.replacing ?? "Wird ersetzt…")
                          : (labels?.replace ?? "Ersetzen")}
                      </button>
                    )}
                    {canRemove && (
                      <button
                        type="button"
                        disabled={pending === `removing-${item.id}`}
                        onClick={() => handleRemove(item.id)}
                        className="text-[var(--status-bad-fg)] hover:underline text-xs disabled:opacity-50"
                      >
                        {pending === `removing-${item.id}`
                          ? (labels?.removing ?? "Wird entfernt…")
                          : (labels?.remove ?? "Entfernen")}
                      </button>
                    )}
                    {!item.downloadUrl && item.availabilityStatus !== "available" && !canRemove && !canReplace && (
                      <span className="text-xs text-[var(--shell-text-muted)]">–</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <FilesPreviewDialog
        fileName={target?.fileName ?? null}
        sizeBytes={target?.sizeBytes}
        previewHref={target?.previewHref ?? ""}
        downloadHref={target?.downloadHref ?? ""}
        onClose={close}
      />
    </div>
  );
}
