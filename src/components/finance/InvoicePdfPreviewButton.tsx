"use client";

import { FilesPreviewDialog } from "@/components/files/FilesPreviewDialog";
import { useFilePreview } from "@/hooks/use-file-preview";
import { Routes } from "@/lib/routes";

export function InvoicePdfPreviewButton({
  invoiceId,
  fileName,
  label,
}: {
  invoiceId: string;
  fileName: string;
  label: string;
}) {
  const href = `${Routes.finance.invoice(invoiceId)}/export.pdf`;
  const { target, openFile, close } = useFilePreview();
  return (
    <>
      <button
        type="button"
        className="ui-link text-sm whitespace-nowrap"
        onClick={() =>
          openFile({ fileName, previewHref: href, downloadHref: href })
        }
      >
        {label}
      </button>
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
