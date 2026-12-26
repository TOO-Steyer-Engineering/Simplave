"use client";

import { Button } from "@/components/ui/button";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useI18n } from "@/i18n/I18nProvider";
import { useRouter } from "next/navigation";
import type { TenantLegalRuntimeStatusItem } from "@/lib/legal/actions";
import { assignTenantLegalRuntime, activateTenantLegalRuntime, rollbackTenantLegalRuntime } from "@/lib/legal/actions";
import { useState } from "react";

const RELEASE_STATUS_KEYS: Record<string, string> = {
  inactive: "legal.settings.runtimeReleaseStatus",
  scheduled: "legal.settings.runtimeReleaseStatus",
  active: "legal.settings.runtimeReleaseStatus",
  rolled_back: "legal.settings.runtimeReleaseStatus",
  superseded: "legal.settings.runtimeReleaseStatus",
};

const ACTIVATION_MODE_KEYS: Record<string, string> = {
  manual: "legal.settings.activationModeManual",
  country_default: "legal.settings.activationModeCountryDefault",
  tenant_override: "legal.settings.activationModeTenantOverride",
  staged_rollout: "legal.settings.activationModeStagedRollout",
};


type Props = {
  items: TenantLegalRuntimeStatusItem[];
  tenantId: string | null;
  jurisdictionFilter: string | null;
  releasableJurisdictions: string[];
  allJurisdictions: string[];
};

export function LegalRuntimeAdminClient({ items, tenantId, jurisdictionFilter, releasableJurisdictions, allJurisdictions }: Props) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const [creating, setCreating] = useState<string | null>(null);
  const [activating, setActivating] = useState<string | null>(null);
  const [rollingBack, setRollingBack] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = jurisdictionFilter
    ? items.filter((i) => i.jurisdictionCode === jurisdictionFilter)
    : items;
  const assignedJurisdictions = new Set(items.map((i) => i.jurisdictionCode));
  const unassignedReleasable = releasableJurisdictions.filter((j) => !assignedJurisdictions.has(j));

  const handleAssign = async (jurisdictionCode: string) => {
    if (!tenantId) {
      setError("tenant_required");
      return;
    }
    setCreating(jurisdictionCode);
    setError(null);
    try {
      const res = await assignTenantLegalRuntime({
        tenantId,
        jurisdictionCode,
        releaseStatus: "inactive",
        activationMode: "manual",
      });
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setCreating(null);
    }
  };

  const handleActivate = async (assignmentId: string) => {
    setActivating(assignmentId);
    setError(null);
    try {
      const res = await activateTenantLegalRuntime({ assignmentId });
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setActivating(null);
    }
  };

  const handleRollback = async (assignmentId: string, previousId: string) => {
    setRollingBack(assignmentId);
    setError(null);
    try {
      const res = await rollbackTenantLegalRuntime({ assignmentId, previousAssignmentId: previousId });
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setRollingBack(null);
    }
  };

  if (!tenantId) {
    return (
      <div className="rounded bg-[var(--status-warn-bg)] p-4 text-[var(--status-warn-fg)]">
        {t("legal.settings.runtime")}: {t("common.noData")} – Tenant-Kontext erforderlich
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded bg-[var(--status-bad-bg)] p-3 text-sm text-[var(--status-bad-fg)]">
          {error}
        </div>
      )}
      <p className="text-sm text-[var(--shell-text-secondary)]">
        Tenant: {tenantId.slice(0, 8)}… | {t("legal.settings.runtimeAssignments")}: {filtered.length}
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4"
          >
            <h3 className="font-bold">{item.jurisdictionCode}</h3>
            <p className="mt-1 text-sm">
              <span className="text-[var(--shell-text-secondary)]">{t("legal.settings.releaseStatus")}: </span>
              <span
                className={`rounded px-1.5 py-0.5 text-xs ${
                  item.releaseStatus === "active"
                    ? "ui-status ui-status--ok"
                    : item.releaseStatus === "scheduled"
                      ? "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-company-primary"
                      : "bg-[var(--color-neutral-100)] text-[var(--shell-text-primary)]"
                }`}
              >
                {item.releaseStatus}
              </span>
            </p>
            <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">
              {t("legal.settings.activationMode")}: {t(ACTIVATION_MODE_KEYS[item.activationMode] ?? item.activationMode)}
            </p>
            {item.effectiveFrom && (
              <p className="text-xs text-[var(--shell-text-secondary)]">
                {t("legal.settings.effectiveFrom")}: {fmt.date(item.effectiveFrom)}
              </p>
            )}
            {item.effectiveTo && (
              <p className="text-xs text-[var(--shell-text-secondary)]">
                {t("legal.settings.effectiveTo")}: {fmt.date(item.effectiveTo)}
              </p>
            )}
            <div className="mt-3 flex flex-col gap-2">
              {(item.releaseStatus === "inactive" || item.releaseStatus === "scheduled") && (
                <Button
                  type="button"
                  variant="success"
                  size="sm"
                  onClick={() => handleActivate(item.id)}
                  disabled={activating !== null}
                >
                  {activating === item.id ? "…" : t("legal.settings.activateAssignment")}
                </Button>
              )}
              {item.releaseStatus === "active" && item.rollbackAllowed && item.previousAssignmentId && (
                <Button
                  type="button"
                  variant="warning"
                  size="sm"
                  onClick={() => handleRollback(item.id, item.previousAssignmentId!)}
                  disabled={rollingBack !== null}
                >
                  {rollingBack === item.id ? "…" : t("legal.settings.rollbackAssignment")}
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
      {unassignedReleasable.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-2 text-sm font-medium">{t("legal.settings.runtimeAssignments")} – neu</h3>
          <div className="flex flex-wrap gap-2">
            {unassignedReleasable.map((jur) => (
              <Button
                key={jur}
                type="button"
                variant="default"
                size="sm"
                onClick={() => handleAssign(jur)}
                disabled={creating !== null}
              >
                {creating === jur ? "…" : `${jur} – Create Assignment`}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
