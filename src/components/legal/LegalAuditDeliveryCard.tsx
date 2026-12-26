"use client";

import { Button } from "@/components/ui/button";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { CardContentSkeleton } from "@/components/ui/loading-skeletons";
import { useI18n } from "@/i18n/I18nProvider";
import {
  getComplianceEvidenceSnapshotsAction,
  createComplianceEvidenceSnapshotAction,
  exportComplianceEvidenceSnapshotAction,
  updateSnapshotReviewAction,
  transitionResolutionAction,
  closeResolutionAction,
  reopenResolutionAction,
  type LegalComplianceEvidenceSnapshotItem,
} from "@/lib/legal/actions";
import { useTransition, useEffect, useState } from "react";

type Props = {
  tenantId: string;
  initialSnapshots: LegalComplianceEvidenceSnapshotItem[];
};

const REVIEW_STATUS_KEYS: Record<string, string> = {
  open: "legal.settings.reviewStatusOpen",
  reviewed: "legal.settings.reviewStatusReviewed",
  confirmed: "legal.settings.reviewStatusConfirmed",
  escalated: "legal.settings.reviewStatusEscalated",
};

const RESOLUTION_STATUS_KEYS: Record<string, string> = {
  open: "legal.settings.resolutionStatusOpen",
  in_review: "legal.settings.resolutionStatusInReview",
  confirmed: "legal.settings.resolutionStatusConfirmed",
  exception_granted: "legal.settings.resolutionStatusExceptionGranted",
  rejected: "legal.settings.resolutionStatusRejected",
  closed: "legal.settings.resolutionStatusClosed",
};

function triggerDownload(json: string, filename: string) {
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function LegalAuditDeliveryCard({ tenantId, initialSnapshots }: Props) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();
  const [pending, startTransition] = useTransition();
  const [snapshots, setSnapshots] = useState<LegalComplianceEvidenceSnapshotItem[]>(initialSnapshots);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState(initialSnapshots.length === 0);

  useEffect(() => {
    if (initialSnapshots.length > 0) {
      setSnapshots(initialSnapshots);
      setLoading(false);
    } else {
      setLoading(true);
      getComplianceEvidenceSnapshotsAction(tenantId, 10)
        .then(setSnapshots)
        .finally(() => setLoading(false));
    }
  }, [tenantId, initialSnapshots]);

  const handleCreateSnapshot = (windowDays: 7 | 30 | 90) => {
    startTransition(async () => {
      setMessage(null);
      const result = await createComplianceEvidenceSnapshotAction(tenantId, windowDays);
      if (result.ok) {
        setMessage({ type: "success", text: t("legal.settings.snapshotCreated") });
        const updated = await getComplianceEvidenceSnapshotsAction(tenantId, 10);
        setSnapshots(updated);
      } else {
        setMessage({
          type: "error",
          text: t(`legal.settings.snapshotError.${result.error}`) !== `legal.settings.snapshotError.${result.error}`
            ? t(`legal.settings.snapshotError.${result.error}`)
            : t("legal.settings.snapshotError.create_failed"),
        });
      }
    });
  };

  const handleExport = (snapshotId?: string | null) => {
    startTransition(async () => {
      setMessage(null);
      const result = await exportComplianceEvidenceSnapshotAction(tenantId, snapshotId);
      if (result.ok) {
        triggerDownload(result.json, result.filename);
        setMessage({ type: "success", text: t("legal.settings.exportSuccess") });
      } else {
        setMessage({
          type: "error",
          text: t(`legal.settings.snapshotError.${result.error}`) !== `legal.settings.snapshotError.${result.error}`
            ? t(`legal.settings.snapshotError.${result.error}`)
            : t("legal.settings.snapshotError.export_failed"),
        });
      }
    });
  };

  const handleReview = (reviewId: string, newStatus: "reviewed" | "confirmed" | "escalated") => {
    startTransition(async () => {
      setMessage(null);
      const result = await updateSnapshotReviewAction(tenantId, reviewId, newStatus);
      if (result.ok && newStatus === "confirmed") {
        await transitionResolutionAction(
          tenantId,
          "snapshot_review",
          reviewId,
          "confirmed",
          "approve"
        );
      }
      if (result.ok) {
        setMessage({ type: "success", text: t("common.saved") });
        const updated = await getComplianceEvidenceSnapshotsAction(tenantId, 10);
        setSnapshots(updated);
      } else {
        const key = `legal.settings.reviewError.${result.error}`;
        setMessage({
          type: "error",
          text: t(key) !== key ? t(key) : t("legal.settings.reviewError.update_failed"),
        });
      }
    });
  };

  const handleClose = (reviewId: string) => {
    const reason = window.prompt(t("legal.settings.closureReason"));
    if (!reason?.trim()) return;
    startTransition(async () => {
      setMessage(null);
      const result = await closeResolutionAction(tenantId, "snapshot_review", reviewId, reason);
      if (result.ok) {
        setMessage({ type: "success", text: t("common.saved") });
        const updated = await getComplianceEvidenceSnapshotsAction(tenantId, 10);
        setSnapshots(updated);
      } else {
        const key = `legal.settings.resolutionError.${result.error}`;
        setMessage({
          type: "error",
          text: t(key) !== key ? t(key) : t("legal.settings.resolutionError.closure_reason_required"),
        });
      }
    });
  };

  const handleReopen = (reviewId: string) => {
    startTransition(async () => {
      setMessage(null);
      const result = await reopenResolutionAction(tenantId, "snapshot_review", reviewId);
      if (result.ok) {
        setMessage({ type: "success", text: t("common.saved") });
        const updated = await getComplianceEvidenceSnapshotsAction(tenantId, 10);
        setSnapshots(updated);
      } else {
        const key = `legal.settings.resolutionError.${result.error}`;
        setMessage({
          type: "error",
          text: t(key) !== key ? t(key) : t("legal.settings.resolutionError.reopen_not_allowed"),
        });
      }
    });
  };

  if (loading) {
    return (
      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <CardContentSkeleton className="border-0 bg-transparent p-0 shadow-none" />
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <h3 className="font-medium">{t("legal.settings.auditDelivery")}</h3>
      <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{t("legal.settings.auditDeliveryHelp")}</p>
      <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{t("legal.settings.evidenceExportFilenameHint")}</p>

      {message && (
        <p
          className={`mt-2 text-sm ${message.type === "success" ? "text-[var(--status-ok-fg)]" : "text-[var(--status-bad-fg)]"}`}
        >
          {message.text}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="default"
          size="sm"
          onClick={() => handleCreateSnapshot(30)}
          disabled={pending}
        >
          {pending ? t("common.loading") : t("legal.settings.createSnapshot")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => handleExport(null)}
          disabled={pending}
        >
          {t("legal.settings.exportCurrent")}
        </Button>
      </div>

      {snapshots.length > 0 ? (
        <div className="mt-4">
          <h4 className="text-sm font-medium text-[var(--shell-text-secondary)]">
            {t("legal.settings.recentSnapshots")}
          </h4>
          <ul className="mt-1 space-y-2 text-sm">
            {snapshots.slice(0, 5).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--shell-border-subtle)] p-2">
                <span>
                  {fmt.dateTime(s.createdAt)} – {s.sourceTimeWindowDays}d
                  {s.reviewStatus && (
                    <span className="ml-2 rounded bg-[var(--color-neutral-100)] px-1.5 py-0.5 text-xs">
                      {t(REVIEW_STATUS_KEYS[s.reviewStatus] ?? "legal.settings.reviewStatusOpen")}
                    </span>
                  )}
                  {s.resolutionStatus && (
                    <span className="ml-2 rounded bg-[var(--color-neutral-100)] px-1.5 py-0.5 text-xs">
                      {t(RESOLUTION_STATUS_KEYS[s.resolutionStatus] ?? "legal.settings.resolutionStatusOpen")}
                    </span>
                  )}
                </span>
                <div className="flex flex-wrap gap-1">
                  {s.reviewId && (s.resolutionStatus === "confirmed" || s.resolutionStatus === "exception_granted") && (
                    <button
                      type="button"
                      onClick={() => handleClose(s.reviewId!)}
                      disabled={pending}
                      className="ui-status ui-status--ok disabled:opacity-50"
                    >
                      {t("legal.settings.closeCase")}
                    </button>
                  )}
                  {s.reviewId && (s.resolutionStatus === "closed" || s.resolutionStatus === "rejected") && (
                    <button
                      type="button"
                      onClick={() => handleReopen(s.reviewId!)}
                      disabled={pending}
                      className="ui-status ui-status--warn disabled:opacity-50"
                    >
                      {t("legal.settings.reopenCase")}
                    </button>
                  )}
                  {s.reviewId && s.reviewStatus === "open" && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleReview(s.reviewId!, "reviewed")}
                        disabled={pending}
                        className="ui-status ui-status--warn disabled:opacity-50"
                      >
                        {t("legal.settings.markReviewed")}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReview(s.reviewId!, "confirmed")}
                        disabled={pending}
                        className="ui-status ui-status--ok disabled:opacity-50"
                      >
                        {t("legal.settings.markConfirmed")}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReview(s.reviewId!, "escalated")}
                        disabled={pending}
                        className="ui-status ui-status--bad disabled:opacity-50"
                      >
                        {t("legal.settings.escalate")}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => handleExport(s.id)}
                    disabled={pending}
                    className="rounded px-2 py-0.5 text-xs text-company-primary hover:ui-surface-brand-tint dark:text-company-primary dark:hover:bg-[color-mix(in_srgb,var(--theme-brand-primary)_18%,transparent)] disabled:opacity-50"
                  >
                    {t("legal.settings.export")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-4 text-sm text-[var(--shell-text-muted)]">{t("legal.settings.noSnapshots")}</p>
      )}
    </div>
  );
}
