"use client";
import { Button } from "@/components/ui/button";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { CardContentSkeleton } from "@/components/ui/loading-skeletons";
import { useI18n } from "@/i18n/I18nProvider";
import {
  getResolutionsAction,
  getSlaForResolutionsAction,
  runSlaGovernanceCheckAction,
  disableAutoClosureAction,
} from "@/lib/legal/actions";
import { useTransition, useEffect, useState, useCallback } from "react";

type Props = {
  tenantId: string;
};

type ResolutionWithSla = {
  id: string;
  caseType: string;
  caseId: string;
  resolutionStatus: string;
  closedAt: string | null;
  targetResolutionAt: string | null;
  overdueSince: string | null;
  slaStatus: string;
  governanceEscalatedAt: string | null;
  eligibleForAutoClosure: boolean;
  autoClosureDisabledAt: string | null;
};

const SLA_STATUS_KEYS: Record<string, string> = {
  on_track: "legal.settings.slaStatusOnTrack",
  approaching_due: "legal.settings.slaStatusApproachingDue",
  overdue: "legal.settings.slaStatusOverdue",
  governance_escalated: "legal.settings.slaStatusGovernanceEscalated",
};

export function LegalSlaGovernanceCard({ tenantId }: Props) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();
  const [pending, startTransition] = useTransition();
  const [items, setItems] = useState<ResolutionWithSla[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const resolutions = await getResolutionsAction(tenantId, { limit: 20 });
      const openResolutions = resolutions.filter(
        (r) =>
          r.resolutionStatus === "open" ||
          r.resolutionStatus === "in_review" ||
          r.resolutionStatus === "confirmed" ||
          r.resolutionStatus === "exception_granted"
      );
      const resolutionIds = openResolutions.map((r) => r.id);
      const slaList = resolutionIds.length > 0
        ? await getSlaForResolutionsAction(tenantId, resolutionIds)
        : [];
      const slaMap = new Map(slaList.map((s) => [s.resolutionId, s]));
      setItems(
        openResolutions.map((r) => {
          const sla = slaMap.get(r.id);
          return {
            id: r.id,
            caseType: r.caseType,
            caseId: r.caseId,
            resolutionStatus: r.resolutionStatus,
            closedAt: r.closedAt,
            targetResolutionAt: sla?.targetResolutionAt ?? null,
            overdueSince: sla?.overdueSince ?? null,
            slaStatus: sla?.slaStatus ?? "on_track",
            governanceEscalatedAt: sla?.governanceEscalatedAt ?? null,
            eligibleForAutoClosure: sla?.eligibleForAutoClosure ?? false,
            autoClosureDisabledAt: sla?.autoClosureDisabledAt ?? null,
          };
        })
      );
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRunCheck = () => {
    startTransition(async () => {
      setMessage(null);
      const result = await runSlaGovernanceCheckAction(tenantId);
      if (result.ok) {
        setMessage({
          type: "success",
          text: t("legal.settings.slaCheckResult").replace("{checked}", String(result.resolutionsChecked)).replace("{updated}", String(result.slaUpdated)).replace("{escalated}", String(result.escalationsTriggered)),
        });
        await load();
      } else {
        setMessage({ type: "error", text: result.error });
      }
    });
  };

  const handleDisableAutoClosure = (resolutionId: string) => {
    startTransition(async () => {
      setMessage(null);
      const result = await disableAutoClosureAction(tenantId, resolutionId);
      if (result.ok) {
        setMessage({ type: "success", text: t("common.saved") });
        await load();
      } else {
        setMessage({ type: "error", text: result.error });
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

  const overdueCount = items.filter((i) => i.slaStatus === "overdue" || i.slaStatus === "governance_escalated").length;
  const approachingCount = items.filter((i) => i.slaStatus === "approaching_due").length;

  return (
    <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <h3 className="font-medium">{t("legal.settings.slaGovernance")}</h3>
      <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{t("legal.settings.slaGovernanceHelp")}</p>

      {message && (
        <p
          className={`mt-2 text-sm ${message.type === "success" ? "text-[var(--status-ok-fg)]" : "text-[var(--status-bad-fg)]"}`}
        >
          {message.text}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="default" size="sm" type="button" onClick={handleRunCheck} disabled={pending}>
          {pending ? t("common.loading") : t("legal.settings.triggerSlaCheck")}
        </Button>
      </div>

      {(overdueCount > 0 || approachingCount > 0) && (
        <p className="mt-2 text-xs text-[var(--status-warn-fg)]">
          {overdueCount > 0 && t("legal.settings.overdueCount").replace("{count}", String(overdueCount))}
          {overdueCount > 0 && approachingCount > 0 && " · "}
          {approachingCount > 0 && t("legal.settings.approachingDueCount").replace("{count}", String(approachingCount))}
        </p>
      )}

      {items.length > 0 ? (
        <ul className="mt-3 space-y-2 text-sm">
          {items.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--shell-border-subtle)] p-2"
            >
              <span>
                {r.caseId.slice(0, 8)}…
                <span
                  className={`ml-2 rounded px-1.5 py-0.5 text-xs ${
                    r.slaStatus === "overdue" || r.slaStatus === "governance_escalated"
                      ? "ui-status ui-status--bad"
                      : r.slaStatus === "approaching_due"
                        ? "ui-status ui-status--warn"
                        : "bg-[var(--color-neutral-100)]"
                  }`}
                >
                  {t(SLA_STATUS_KEYS[r.slaStatus] ?? "legal.settings.slaStatusOnTrack")}
                </span>
                {r.targetResolutionAt && (
                  <span className="ml-2 text-xs text-[var(--shell-text-muted)]">
                    {t("legal.settings.dueBy")} {fmt.date(r.targetResolutionAt)}
                  </span>
                )}
              </span>
              {!r.autoClosureDisabledAt &&
                !r.closedAt &&
                (r.resolutionStatus === "confirmed" || r.resolutionStatus === "exception_granted") && (
                <Button variant="outline" size="sm" type="button" onClick={() => handleDisableAutoClosure(r.id)}
                  disabled={pending}
                  className="rounded px-2 py-0.5 text-xs text-[var(--shell-text-secondary)] hover:bg-[var(--shell-nav-hover-bg)] disabled:opacity-50"
                >
                  {t("legal.settings.disableAutoClosure")}
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-[var(--shell-text-muted)]">{t("legal.settings.noOpenResolutions")}</p>
      )}
    </div>
  );
}
