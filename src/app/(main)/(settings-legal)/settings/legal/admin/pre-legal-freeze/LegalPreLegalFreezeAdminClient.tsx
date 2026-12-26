"use client";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PreLegalFreezeStatusItem } from "@/lib/legal/actions";
import { createPreLegalFreezeSnapshot } from "@/lib/legal/actions";

type LegalPreLegalFreezeAdminClientProps = {
  items: PreLegalFreezeStatusItem[];
};

const STATUS_KEYS: Record<string, string> = {
  not_ready: "legal.settings.preLegalFreezeStatusNotReady",
  needs_qa: "legal.settings.preLegalFreezeStatusNeedsQa",
  qa_passed_pending_freeze: "legal.settings.preLegalFreezeStatusQaPassedPendingFreeze",
  pre_legal_frozen: "legal.settings.preLegalFreezeStatusPreLegalFrozen",
};

export function LegalPreLegalFreezeAdminClient({ items }: LegalPreLegalFreezeAdminClientProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [creating, setCreating] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreateSnapshot = async (jurisdictionCode: string) => {
    setCreating(jurisdictionCode);
    setError(null);
    try {
      const res = await createPreLegalFreezeSnapshot(jurisdictionCode, `Pre-Legal-Freeze ${new Date().toISOString().slice(0, 10)}`);
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setCreating(null);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded bg-[var(--status-bad-bg)] p-3 text-sm text-[var(--status-bad-fg)]">
          {error}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {items.map((item) => (
          <div
            key={item.jurisdictionCode}
            className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4"
          >
            <h3 className="font-bold">{item.jurisdictionCode}</h3>
            <p className="mt-1 text-sm">
              <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.preLegalFreezeStatus")}: </span>
              <span
                className={`rounded px-1.5 py-0.5 text-xs ${
                  item.preLegalFreezeStatus === "pre_legal_frozen"
                    ? "ui-status ui-status--ok"
                    : item.preLegalFreezeStatus === "qa_passed_pending_freeze"
                      ? "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-company-primary"
                      : item.preLegalFreezeStatus === "needs_qa"
                        ? "ui-status ui-status--warn"
                        : "bg-[var(--color-neutral-100)] text-[var(--shell-text-primary)]"
                }`}
              >
                {t(STATUS_KEYS[item.preLegalFreezeStatus] ?? item.preLegalFreezeStatus)}
              </span>
            </p>
            <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">
              {t("legal.settings.coveragePercent")}: {item.coveragePercent}%
            </p>
            <p className="text-xs text-[var(--shell-text-secondary)]">
              {t("legal.settings.blockingIssuesCount")}: {item.blockingIssuesCount}
            </p>
            <p className="text-xs text-[var(--shell-text-secondary)]">
              {t("legal.settings.failConsistencyFindingsCount")}: {item.failConsistencyFindingsCount}
            </p>
            <p className="text-xs text-[var(--shell-text-secondary)]">
              {t("legal.settings.requiredDocsQaPassed")}: {item.requiredDocsQAPassed ? "✓" : "✗"}
            </p>
            {item.latestFreezeSnapshotId && (
              <p className="mt-1 truncate text-xs text-[var(--shell-text-muted)]">{item.latestFreezeSnapshotId}</p>
            )}
            <Button
              type="button"
              variant="default"
              size="sm"
              className="mt-3 w-full"
              onClick={() => handleCreateSnapshot(item.jurisdictionCode)}
              disabled={
                creating !== null ||
                item.preLegalFreezeStatus !== "qa_passed_pending_freeze"
              }
            >
              {creating === item.jurisdictionCode ? "..." : t("legal.settings.createPreLegalFreezeSnapshot")}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
