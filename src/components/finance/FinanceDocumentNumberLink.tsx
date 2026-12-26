"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  financeCoreDocumentFullPageHref,
  type FinanceCoreDocumentKind,
} from "@/lib/finance/finance-core-document-kind";
import { financeDocumentListIntent } from "@/lib/finance/finance-document-list-intent";
import { useFinanceDocumentListDialog } from "@/components/finance/FinanceDocumentListDialogHost";

type Props = {
  kind: FinanceCoreDocumentKind;
  documentId: string;
  label: ReactNode;
  status?: string | null;
  className?: string;
  title?: string;
};

export function FinanceDocumentNumberLink({
  kind,
  documentId,
  label,
  status,
  className,
  title,
}: Props) {
  const { openDocument } = useFinanceDocumentListDialog();
  const router = useRouter();

  return (
    <button
      type="button"
      title={title}
      className={cn("ui-link cursor-pointer text-left font-inherit", className)}
      onClick={() => {
        const href = financeCoreDocumentFullPageHref(kind, documentId);
        // Angebot, AB und Rechnung öffnen als Vollseite; die Vorschau gibt es per Rechtsklick → Details.
        if ((kind === "offer" || kind === "order" || kind === "invoice") && href) {
          router.push(href);
          return;
        }
        if (financeDocumentListIntent(kind, status) === "edit-draft" && href) {
          router.push(href);
          return;
        }
        openDocument({ kind, documentId });
      }}
    >
      {label}
    </button>
  );
}
