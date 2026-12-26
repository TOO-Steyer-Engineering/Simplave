"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LetterheadHtmlPreviewDialog } from "@/components/company/LetterheadHtmlPreviewDialog";
import { saveFinanceDocumentAsDraft } from "@/app/(main)/dashboard/finance/_actions/finance-document-draft";
import { useT } from "@/i18n/useT";
import type { FinanceCoreDocumentKind } from "@/lib/finance/finance-core-document-kind";
import { financeDocumentAllowsDraftSave } from "@/lib/finance/finance-document-draft";
import { appToast } from "@/lib/ui/app-toast";
import { useRouter } from "next/navigation";

export function FinanceDocumentWorkbenchActions({
  kind,
  documentId,
  status,
  canWrite,
  showDraftSave = true,
}: {
  kind: FinanceCoreDocumentKind;
  documentId: string;
  status: string;
  canWrite: boolean;
  /** false: nur Vorschau (Belegkopf, wo „Als Entwurf speichern“ nichts bringt). */
  showDraftSave?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const canSaveDraft = showDraftSave && canWrite && financeDocumentAllowsDraftSave(kind, status);

  async function openPreview() {
    setPreviewLoading(true);
    try {
      const response = await fetch(
        `/api/finance/documents/preview?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(documentId)}`,
      );
      if (!response.ok) {
        appToast.error(t("financeDocumentWorkbench.previewFailed"));
        return;
      }
      setPreviewHtml(await response.text());
      setPreviewOpen(true);
    } catch {
      appToast.error(t("financeDocumentWorkbench.previewFailed"));
    } finally {
      setPreviewLoading(false);
    }
  }

  async function saveDraft() {
    setSaving(true);
    try {
      const result = await saveFinanceDocumentAsDraft(kind, documentId);
      if (!result.ok) {
        appToast.error(
          result.error === "not_draft"
            ? t("financeDocumentWorkbench.notDraft")
            : t("financeDocumentWorkbench.saveFailed"),
        );
        return;
      }
      appToast.success(t("financeDocumentWorkbench.savedDraft"));
      router.refresh();
    } catch {
      appToast.error(t("financeDocumentWorkbench.saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button type="button" variant="outline" size="default" disabled={previewLoading} onClick={() => void openPreview()}>
        {previewLoading ? t("financeDocumentWorkbench.loadingPreview") : t("financeDocumentWorkbench.preview")}
      </Button>
      {canSaveDraft ? (
        <Button type="button" variant="outline" size="default" disabled={saving} onClick={() => void saveDraft()}>
          {t("financeDocumentWorkbench.saveDraft")}
        </Button>
      ) : null}
      <LetterheadHtmlPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        htmlTemplate={previewHtml}
        title={t("financeDocumentWorkbench.previewTitle")}
        pdfHref={`/api/finance/documents/pdf?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(documentId)}`}
      />
    </>
  );
}
