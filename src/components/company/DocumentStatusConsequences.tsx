"use client";

import { Camera, Info, Lock } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { Button } from "@/components/ui/button";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { useT } from "@/i18n/useT";
import { isSnapshotRequiredForDocumentStatus } from "@/lib/company/document-lifecycle";
import type { DocumentLifecycleStage } from "@/lib/company/document-lifecycle";

export type DocumentStatusConsequencesProps = {
  currentStatus: DocumentLifecycleStage;
  targetStatus: DocumentLifecycleStage;
  documentType: "quote" | "invoice" | "credit_note" | "order" | "dunning" | "delivery_note" | "hr_contract" | "hr_letter" | "proforma_invoice" | "receipt" | "expense_receipt" | "payment_confirmation";
  variant?: "banner" | "icon";
};

const LOCKED_STATUSES = new Set<DocumentLifecycleStage>(["sent", "finalized", "paid", "void"]);

export function DocumentStatusConsequences({
  currentStatus,
  targetStatus,
  documentType,
  variant = "banner",
}: DocumentStatusConsequencesProps) {
  const t = useT();

  const snapshotWillBeCreated =
    !isSnapshotRequiredForDocumentStatus(currentStatus) &&
    isSnapshotRequiredForDocumentStatus(targetStatus);

  const editWillBeLocked =
    !LOCKED_STATUSES.has(currentStatus) && LOCKED_STATUSES.has(targetStatus);

  if (!snapshotWillBeCreated && !editWillBeLocked) {
    return null;
  }

  const docTypeLabel = t(`company.documentChain.documentType.${documentType}`);
  const title = t("company.documentUi.statusConsequences.title");
  const snapshotText = snapshotWillBeCreated
    ? t("company.documentUi.statusConsequences.snapshotWillBeCreated", { documentType: docTypeLabel })
    : null;
  const lockText = editWillBeLocked
    ? t("company.documentUi.statusConsequences.editWillBeLocked", { documentType: docTypeLabel })
    : null;

  if (variant === "icon") {
    return (
      <BrowseHoverHint
        title={title}
        body={[snapshotText, lockText].filter(Boolean).join("\n\n")}
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
            aria-label={title}
          />
        }
      >
        <Info className="size-3.5 text-[var(--status-warn-fg)]" aria-hidden />
      </BrowseHoverHint>
    );
  }

  return (
    <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-3 space-y-2 text-sm">
      <div className="font-medium text-[var(--status-warn-fg)]">
        {t("company.documentUi.statusConsequences.title")}
      </div>

      {snapshotWillBeCreated && (
        <div className="flex items-start gap-1.5 text-[var(--status-warn-fg)]">
          <Camera className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            {t("company.documentUi.statusConsequences.snapshotWillBeCreated", { documentType: docTypeLabel })}
          </span>
        </div>
      )}

      {editWillBeLocked && (
        <div className="flex items-start gap-1.5 text-[var(--status-warn-fg)]">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            {t("company.documentUi.statusConsequences.editWillBeLocked", { documentType: docTypeLabel })}
          </span>
        </div>
      )}
    </div>
  );
}
