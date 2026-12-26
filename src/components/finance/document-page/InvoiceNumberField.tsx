"use client";

import { updateInvoiceNumber } from "@/app/(main)/dashboard/finance/_actions/invoice-duplicate";
import { DocumentNumberField } from "@/components/finance/document-page/DocumentNumberField";
import { useT } from "@/i18n/useT";

export function InvoiceNumberField({ invoiceId, initial }: { invoiceId: string; initial: string }) {
  const t = useT();
  return (
    <DocumentNumberField
      initial={initial}
      save={(next) => updateInvoiceNumber(invoiceId, next)}
      savedMessage={t("financeDocumentPage.invoiceNumberSaved")}
    />
  );
}
