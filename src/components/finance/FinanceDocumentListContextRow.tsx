"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useFinanceDocumentListDialog } from "@/components/finance/FinanceDocumentListDialogHost";
import { AppTableContextRow } from "@/components/ui/app-table";
import { useT } from "@/i18n/useT";
import {
  financeCoreDocumentFullPageHref,
  type FinanceCoreDocumentKind,
} from "@/lib/finance/finance-core-document-kind";
import {
  buildFinanceDocumentListContextActionSpecs,
  isFinanceDeletableDraft,
} from "@/lib/finance/finance-document-list-intent";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";

type Props = {
  kind: FinanceCoreDocumentKind;
  documentId: string;
  status?: string | null;
  className?: string;
  /** Weitere Einträge nach „Öffnen“/„Details“, z. B. Angenommen/Abgelehnt beim Angebot. */
  extraActions?: ListTableRowAction[];
  children: ReactNode;
};

export function FinanceDocumentListContextRow({
  kind,
  documentId,
  status,
  className,
  extraActions,
  children,
}: Props) {
  const { openDocument, canDeleteDrafts, requestDeleteDraft } = useFinanceDocumentListDialog();
  const router = useRouter();
  const t = useT();
  const href = financeCoreDocumentFullPageHref(kind, documentId);
  const rowActions: ListTableRowAction[] = buildFinanceDocumentListContextActionSpecs(
    kind,
    status,
  ).map((spec) => ({
    id: spec.id,
    label: t(spec.labelKey),
    separatorBefore: spec.separatorBefore,
    onSelect: () => {
      if (spec.id === "open-page") {
        if (href) router.push(href);
        return;
      }
      openDocument({ kind, documentId });
    },
  }));
  if (extraActions?.length) rowActions.push(...extraActions);
  if (canDeleteDrafts && isFinanceDeletableDraft(kind, status)) {
    rowActions.push({
      id: "delete-draft",
      label: t("financeDrafts.delete"),
      variant: "destructive",
      separatorBefore: true,
      onSelect: () => requestDeleteDraft({ kind, documentId }),
    });
  }

  return (
    <AppTableContextRow className={className} contextMenuActions={rowActions}>
      {children}
    </AppTableContextRow>
  );
}
