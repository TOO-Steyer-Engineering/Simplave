"use client";
import { Textarea } from "@/components/ui/textarea";

import { useState } from "react";
import { useT } from "@/i18n/useT";
import {
  previewVendorPaymentRunBankFeedbackImportAction,
  importVendorPaymentRunBankFeedbackAction,
} from "../actions";
import type { VendorPaymentRunBankFeedbackImportPreview } from "@/lib/company/vendor-payment-run-bank-feedback-import-types";

type Props = {
  runId: string;
  canImport: boolean;
};

export function BankFeedbackImportPanel({ runId, canImport }: Props) {
  const t = useT();
  const [jsonInput, setJsonInput] = useState("");
  const [preview, setPreview] = useState<VendorPaymentRunBankFeedbackImportPreview | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const handlePreview = async () => {
    if (!jsonInput.trim()) return;
    setIsLoadingPreview(true);
    setPreview(null);
    try {
      const result = await previewVendorPaymentRunBankFeedbackImportAction(runId, jsonInput);
      setPreview(result.preview);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const handleImport = async () => {
    if (!jsonInput.trim() || !preview?.ok) return;
    setIsImporting(true);
    try {
      await importVendorPaymentRunBankFeedbackAction(runId, jsonInput);
    } finally {
      setIsImporting(false);
    }
  };

  const previewOk = preview?.ok ?? false;
  const canExecuteImport =
    canImport && previewOk && (preview?.importableCount ?? 0) > 0;

  return (
    <div className="ui-section p-4 space-y-4">
      <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
        {t("financeVendorPaymentRun.bankFeedbackImportPanel")}
      </h3>
      <p className="text-xs text-[var(--shell-text-secondary)]">
        {t("financeVendorPaymentRun.bankFeedbackImportDesc")}
      </p>
      <p className="text-xs text-[var(--status-warn-fg)]">
        {t("financeVendorPaymentRun.bankFeedbackImportNoBankApi")}
      </p>

      <div>
        <Textarea
          value={jsonInput}
          onChange={(e) => setJsonInput(e.target.value)}
          placeholder={t("financeVendorPaymentRun.bankFeedbackImportPlaceholder")}
          className="w-full h-32 rounded-[5px] border border-input bg-[var(--shell-card-bg)] px-3 py-2 text-sm font-mono"
          disabled={!canImport}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handlePreview}
          disabled={!canImport || !jsonInput.trim() || isLoadingPreview}
          className="rounded-[5px] border border-input bg-[var(--color-neutral-100)] px-4 py-2 text-sm font-medium text-[var(--shell-text-primary)] disabled:opacity-50"
        >
          {isLoadingPreview ? "…" : t("financeVendorPaymentRun.bankFeedbackImportPreview")}
        </button>
        <button
          type="button"
          onClick={handleImport}
          disabled={!canExecuteImport || isImporting}
          className="rounded-[5px] border border-[var(--status-ok)] bg-[var(--status-ok-bg)] px-4 py-2 text-sm font-medium text-[var(--status-ok-fg)] disabled:opacity-50"
        >
          {isImporting ? "…" : t("financeVendorPaymentRun.bankFeedbackImportExecute")}
        </button>
      </div>

      {preview && (
        <div className="space-y-2 rounded-[5px] border border-[var(--shell-border-subtle)] p-3 text-sm">
          <p className="font-medium">
            {t("financeVendorPaymentRun.bankFeedbackImportStats")
              .replace("{total}", String(preview.eventsCount))
              .replace("{importable}", String(preview.importableCount))
              .replace("{blocked}", String(preview.blockedCount))
              .replace("{dupes}", String(preview.duplicateBlockingCount + preview.duplicateSkippedCount))}
          </p>
          <p className="text-xs text-[var(--shell-text-muted)]">
            Run-Level: {preview.runLevelCount} · Item-Level: {preview.itemLevelCount}
          </p>
          {preview.globalErrors.length > 0 && (
            <ul className="list-disc list-inside text-[var(--status-bad-fg)] text-xs">
              {preview.globalErrors.map((e, i) => (
                <li key={i}>
                  [{e.eventIndex >= 0 ? `Event ${e.eventIndex}` : "Global"}]: {e.message}
                </li>
              ))}
            </ul>
          )}
          {preview.events.some((e) => e.blocking_errors.length > 0) && (
            <ul className="list-disc list-inside text-[var(--status-warn-fg)] text-xs">
              {preview.events.flatMap((e) =>
                e.blocking_errors.map((err, i) => (
                  <li key={`${e.eventIndex}-${i}`}>
                    [Event {e.eventIndex}]: {err.message}
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
