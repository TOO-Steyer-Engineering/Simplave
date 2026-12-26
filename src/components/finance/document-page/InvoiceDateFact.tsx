"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { updateInvoiceDraftDates } from "@/app/(main)/dashboard/finance/_actions/invoice-duplicate";
import { DatePicker } from "@/components/ui/date-picker";
import { useT } from "@/i18n/useT";
import { appToast } from "@/lib/ui/app-toast";

/** Rechnungs- oder Fälligkeitsdatum im Entwurf direkt in der Eckdaten-Leiste ändern. */
export function InvoiceDateFact({
  invoiceId,
  field,
  value,
}: {
  invoiceId: string;
  field: "invoiceDate" | "dueDate";
  value: string;
}) {
  const t = useT();
  const router = useRouter();
  const [current, setCurrent] = useState(value);
  const [, startTransition] = useTransition();
  return (
    <DatePicker
      value={current}
      data-invoice-date-fact={field}
      onChange={(next) => {
        setCurrent(next);
        startTransition(async () => {
          const res = await updateInvoiceDraftDates({ invoiceId, [field]: next });
          if (!res.ok) {
            appToast.error(
              res.error === "due_before_issue" ? t("financeDocumentPage.dueBeforeIssue") : t("saveState.feedback.saveFailed"),
            );
            setCurrent(value);
            return;
          }
          router.refresh();
        });
      }}
      className="h-7 w-full justify-start border-transparent bg-transparent px-1 text-left text-[15px] font-semibold shadow-none hover:border-[color:var(--input)] [&_svg]:hidden"
    />
  );
}
