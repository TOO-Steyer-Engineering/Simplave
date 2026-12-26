"use client";

import { useTransition } from "react";

import { archiveFinanceDocumentPdfAction } from "@/app/(main)/dashboard/finance/_actions/finance-document-send";
import { useT } from "@/i18n/useT";
import { appToast } from "@/lib/ui/app-toast";

/** Legt die aktuelle Fassung des Belegs als PDF in den Vorgangsordner (z. B. für früher versendete Belege). */
export function ArchivePdfButton({ kind, documentId }: { kind: "offer" | "order" | "invoice"; documentId: string }) {
  const t = useT();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="ui-link block text-left text-[13px] disabled:opacity-60"
      disabled={pending}
      data-archive-pdf
      onClick={() =>
        startTransition(async () => {
          const res = await archiveFinanceDocumentPdfAction(kind, documentId);
          if (res.ok) appToast.success(t("financeDocumentPage.archivedPdf"));
          else appToast.error(t("saveState.feedback.saveFailed"));
        })
      }
    >
      {pending ? t("financeDocumentPage.archivingPdf") : t("financeDocumentPage.archivePdf")}
    </button>
  );
}
