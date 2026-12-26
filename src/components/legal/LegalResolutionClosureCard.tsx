"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { CardContentSkeleton } from "@/components/ui/loading-skeletons";
import { useI18n } from "@/i18n/I18nProvider";
import {
  getResolutionsAction,
  closeResolutionAction,
  reopenResolutionAction,
} from "@/lib/legal/actions";
import { useTransition, useEffect, useState, useCallback } from "react";

type Props = {
  tenantId: string;
};

type ResolutionItem = {
  id: string;
  caseType: string;
  caseId: string;
  resolutionStatus: string;
  closedAt: string | null;
  closureReason: string | null;
  createdAt: string;
};

const RESOLUTION_STATUS_KEYS: Record<string, string> = {
  open: "legal.settings.resolutionStatusOpen",
  in_review: "legal.settings.resolutionStatusInReview",
  confirmed: "legal.settings.resolutionStatusConfirmed",
  exception_granted: "legal.settings.resolutionStatusExceptionGranted",
  rejected: "legal.settings.resolutionStatusRejected",
  closed: "legal.settings.resolutionStatusClosed",
};

const CASE_TYPE_KEYS: Record<string, string> = {
  snapshot_review: "legal.settings.reviewWorkflow",
  exception: "legal.settings.exceptionHandling",
  campaign: "legal.settings.acknowledgementCampaigns",
};

export function LegalResolutionClosureCard({ tenantId }: Props) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();
  const [pending, startTransition] = useTransition();
  const [resolutions, setResolutions] = useState<ResolutionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    getResolutionsAction(tenantId, { limit: 15 })
      .then((rows) =>
        setResolutions(
          rows.map((r) => ({
            id: r.id,
            caseType: r.caseType,
            caseId: r.caseId,
            resolutionStatus: r.resolutionStatus,
            closedAt: r.closedAt,
            closureReason: r.closureReason,
            createdAt: r.createdAt,
          }))
        )
      )
      .finally(() => setLoading(false));
  }, [tenantId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleClose = (caseType: "snapshot_review" | "exception" | "campaign", caseId: string) => {
    const reason = window.prompt(t("legal.settings.closureReason"));
    if (!reason?.trim()) return;
    startTransition(async () => {
      setMessage(null);
      const result = await closeResolutionAction(tenantId, caseType, caseId, reason);
      if (result.ok) {
        setMessage({ type: "success", text: t("common.saved") });
        load();
      } else {
        const key = `legal.settings.resolutionError.${result.error}`;
        setMessage({
          type: "error",
          text: t(key) !== key ? t(key) : t("legal.settings.resolutionError.closure_reason_required"),
        });
      }
    });
  };

  const handleReopen = (caseType: "snapshot_review" | "exception" | "campaign", caseId: string) => {
    startTransition(async () => {
      setMessage(null);
      const result = await reopenResolutionAction(tenantId, caseType, caseId);
      if (result.ok) {
        setMessage({ type: "success", text: t("common.saved") });
        load();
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
      <h3 className="font-medium">{t("legal.settings.resolutionWorkflow")}</h3>
      <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{t("legal.settings.resolutionStatus")}</p>

      {message && (
        <p
          className={`mt-2 text-sm ${message.type === "success" ? "text-[var(--status-ok-fg)]" : "text-[var(--status-bad-fg)]"}`}
        >
          {message.text}
        </p>
      )}

      {resolutions.length > 0 ? (
        <ul className="mt-3 space-y-2 text-sm">
          {resolutions.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--shell-border-subtle)] p-2"
            >
              <span>
                {t(CASE_TYPE_KEYS[r.caseType] ?? r.caseType)} – {r.caseId.slice(0, 8)}…
                <span className="ml-2 rounded bg-[var(--color-neutral-100)] px-1.5 py-0.5 text-xs">
                  {t(RESOLUTION_STATUS_KEYS[r.resolutionStatus] ?? "legal.settings.resolutionStatusOpen")}
                </span>
                {r.closedAt && (
                  <span className="ml-2 text-xs text-[var(--shell-text-muted)]">
                    {fmt.date(r.closedAt)}
                  </span>
                )}
              </span>
              <div className="flex gap-1">
                {(r.resolutionStatus === "confirmed" || r.resolutionStatus === "exception_granted") && (
                  <button
                    type="button"
                    onClick={() => handleClose(r.caseType as "snapshot_review" | "exception" | "campaign", r.caseId)}
                    disabled={pending}
                    className="ui-status ui-status--ok disabled:opacity-50"
                  >
                    {t("legal.settings.closeCase")}
                  </button>
                )}
                {(r.resolutionStatus === "closed" || r.resolutionStatus === "rejected") && (
                  <button
                    type="button"
                    onClick={() => handleReopen(r.caseType as "snapshot_review" | "exception" | "campaign", r.caseId)}
                    disabled={pending}
                    className="ui-status ui-status--warn disabled:opacity-50"
                  >
                    {t("legal.settings.reopenCase")}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-[var(--shell-text-muted)]">{t("legal.settings.noResolutions")}</p>
      )}
    </div>
  );
}
