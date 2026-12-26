"use client";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import { useRouter } from "next/navigation";
import type { LegalReleaseStatusItem } from "@/lib/legal/actions";
import { createLegalReleaseSnapshot, setLegalReleaseStatus } from "@/lib/legal/actions";
import { useState } from "react";

const RELEASE_STATUS_KEYS: Record<string, string> = {
  not_releasable: "legal.settings.releaseStatusNotReleasable",
  releasable_with_accepted_risks: "legal.settings.releaseStatusReleasableWithAcceptedRisks",
  releasable: "legal.settings.releaseStatusReleasable",
  released: "legal.settings.releaseStatusReleased",
};

type LegalReleaseControlAdminClientProps = {
  items: LegalReleaseStatusItem[];
};

export function LegalReleaseControlAdminClient({ items }: LegalReleaseControlAdminClientProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [creating, setCreating] = useState<string | null>(null);
  const [settingReleased, setSettingReleased] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [snapshotLabel, setSnapshotLabel] = useState<Record<string, string>>({});

  const handleCreateSnapshot = async (jurisdictionCode: string) => {
    setCreating(jurisdictionCode);
    setError(null);
    try {
      const label = snapshotLabel[jurisdictionCode] || `Release ${new Date().toISOString().slice(0, 10)}`;
      const res = await createLegalReleaseSnapshot(jurisdictionCode, label);
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setCreating(null);
    }
  };

  const handleSetReleased = async (item: LegalReleaseStatusItem) => {
    if (!item.latestReleaseSnapshotId) {
      setError("release_snapshot_required");
      return;
    }
    setSettingReleased(item.jurisdictionCode);
    setError(null);
    try {
      const res = await setLegalReleaseStatus(item.jurisdictionCode, "released", {
        releaseSnapshotId: item.latestReleaseSnapshotId,
      });
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setSettingReleased(null);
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
              <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.releaseStatus")}: </span>
              <span
                className={`rounded px-1.5 py-0.5 text-xs ${
                  item.releaseStatus === "released"
                    ? "ui-status ui-status--ok"
                    : item.releaseStatus === "releasable" || item.releaseStatus === "releasable_with_accepted_risks"
                      ? "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-company-primary"
                      : "bg-[var(--color-neutral-100)] text-[var(--shell-text-primary)]"
                }`}
              >
                {t(RELEASE_STATUS_KEYS[item.releaseStatus] ?? item.releaseStatus)}
              </span>
            </p>
            <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">
              {t("legal.settings.requiredDocsPublished")}: {item.requiredDocsPublished ? "✓" : "✗"}
            </p>
            <p className="text-xs text-[var(--shell-text-secondary)]">
              Internal QA: {item.internalQAPassed ? "✓" : "✗"}
            </p>
            <p className="text-xs text-[var(--shell-text-secondary)]">
              {t("legal.settings.counselClosureSatisfied")}: {item.counselClosureSatisfied ? "✓" : "✗"}
            </p>
            <p className="text-xs text-[var(--shell-text-secondary)]">
              Blocking risks: {item.blockingResidualRisksCount}
            </p>
            <p className="text-xs text-[var(--shell-text-secondary)]">
              {t("legal.settings.acceptedResidualRisksCount")}: {item.acceptedResidualRisksCount}
            </p>
            {item.latestReleaseSnapshotId && (
              <p className="mt-1 truncate text-xs text-[var(--shell-text-muted)]" title={item.latestReleaseSnapshotId}>
                {t("legal.settings.adminUi.releaseSnapshotPrefix", {
                  id: `${item.latestReleaseSnapshotId.slice(0, 8)}…`,
                })}
              </p>
            )}
            <div className="mt-3 flex flex-col gap-2">
              {(item.releaseStatus === "releasable" || item.releaseStatus === "releasable_with_accepted_risks") && (
                <>
                  <input
                    type="text"
                    placeholder={t("legal.settings.createReleaseSnapshot")}
                    value={snapshotLabel[item.jurisdictionCode] ?? ""}
                    onChange={(e) => setSnapshotLabel((p) => ({ ...p, [item.jurisdictionCode]: e.target.value }))}
                    className="rounded-lg border px-2 py-1 text-xs"
                  />
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    onClick={() => handleCreateSnapshot(item.jurisdictionCode)}
                    disabled={creating !== null}
                  >
                    {creating === item.jurisdictionCode ? "…" : t("legal.settings.createReleaseSnapshot")}
                  </Button>
                </>
              )}
              {item.releaseStatus === "releasable" || item.releaseStatus === "releasable_with_accepted_risks" ? (
                item.latestReleaseSnapshotId && (
                  <Button
                    type="button"
                    variant="success"
                    size="sm"
                    onClick={() => handleSetReleased(item)}
                    disabled={settingReleased !== null}
                  >
                    {settingReleased === item.jurisdictionCode ? "…" : t("legal.settings.setReleased")}
                  </Button>
                )
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
