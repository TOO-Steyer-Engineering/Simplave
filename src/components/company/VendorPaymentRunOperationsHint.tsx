"use client";

/**
 * VPRH-04: Kompakter Betriebshinweis für Vendor Payment Runs.
 * Klärt Mehrdeutigkeiten: interner Export, manuelle Submission, approved ≠ bankseitig, Finalized ≠ Buchungsprüfung.
 */

import { useT } from "@/i18n/useT";

export function VendorPaymentRunOperationsHint() {
  const t = useT();
  return (
    <details className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
      <summary className="cursor-pointer px-4 py-2 text-sm font-medium text-[var(--shell-text-secondary)]">
        {t("financeVendorPaymentRun.vprhOpsHintTitle")}
      </summary>
      <ul className="list-inside list-disc space-y-1 px-4 pb-3 pt-1 text-xs text-[var(--shell-text-secondary)]">
        <li>{t("financeVendorPaymentRun.vprhOpsHintInternalExport")}</li>
        <li>{t("financeVendorPaymentRun.vprhOpsHintSubmittedManually")}</li>
        <li>{t("financeVendorPaymentRun.vprhOpsHintApprovedNotBank")}</li>
        <li>{t("financeVendorPaymentRun.vprhOpsHintFinalized")}</li>
      </ul>
    </details>
  );
}
