"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useI18n } from "@/i18n/I18nProvider";
import { useRouter, useSearchParams } from "next/navigation";
import { Routes } from "@/lib/routes";
import type { CounselClosureItem, ExternalReviewCycleItem } from "@/lib/legal/actions";
import { saveCounselReviewClosure } from "@/lib/legal/actions";
import { useState } from "react";

const JURISDICTIONS = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];
const CLOSURE_STATUS_KEYS: Record<string, string> = {
  open: "legal.settings.closureStatusOpen",
  ready_for_closure: "legal.settings.closureStatusReadyForClosure",
  closed: "legal.settings.closureStatusClosed",
};

type LegalCounselClosureAdminClientProps = {
  closures: CounselClosureItem[];
  cycles: ExternalReviewCycleItem[];
  jurisdictionFilter: string | null;
};

export function LegalCounselClosureAdminClient({
  closures,
  cycles,
  jurisdictionFilter,
}: LegalCounselClosureAdminClientProps) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);

  const setFilter = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`${Routes.legal.admin.counselClosure}?${params.toString()}`);
  };

  const cycleLabel = (id: string) => cycles.find((c) => c.id === id)?.cycleLabel ?? id.slice(0, 8);

  const handleSetReadyForClosure = async (c: CounselClosureItem) => {
    setUpdating(c.id);
    setError(null);
    try {
      const res = await saveCounselReviewClosure(c.jurisdictionCode, c.reviewCycleId, {
        id: c.id,
        closureStatus: "ready_for_closure",
      });
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setUpdating(null);
    }
  };

  const handleClose = async (c: CounselClosureItem) => {
    setUpdating(c.id);
    setError(null);
    try {
      const res = await saveCounselReviewClosure(c.jurisdictionCode, c.reviewCycleId, {
        id: c.id,
        closureStatus: "closed",
      });
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setUpdating(null);
    }
  };

  const handleCreateAndSetReady = async (cycle: ExternalReviewCycleItem) => {
    setUpdating(cycle.id);
    setError(null);
    try {
      const res = await saveCounselReviewClosure(cycle.jurisdictionCode, cycle.id, {
        closureStatus: "ready_for_closure",
      });
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setUpdating(null);
    }
  };

  const cyclesWithoutClosure = cycles.filter((c) => !closures.some((cl) => cl.reviewCycleId === c.id));

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded bg-[var(--status-bad-bg)] p-3 text-sm text-[var(--status-bad-fg)]">
          {error}
        </div>
      )}
      <div className="flex flex-wrap gap-4">
        <div>
          <label className="mb-1 block text-sm font-medium">{t("legal.settings.jurisdiction")}</label>
          <NativeSelect value={jurisdictionFilter ?? ""} onChange={(e) => setFilter("jurisdiction", e.target.value || null)} className="rounded-lg border border-input bg-transparent px-3 py-2">
            <option value="">Alle</option>
            {JURISDICTIONS.map((j) => (
              <option key={j} value={j}>{j}</option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.jurisdiction")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.externalReviewCycle")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.closureStatus")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.closedBy")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.closedAt")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {closures.length === 0 && cyclesWithoutClosure.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
                  {t("legal.settings.adminUi.noReviewCycles")}
                </td>
              </tr>
            ) : (
              <>
                {closures.map((c) => (
                  <tr key={c.id} className="border-b border-[var(--shell-border-subtle)]">
                    <td className="px-4 py-2">{c.jurisdictionCode}</td>
                    <td className="px-4 py-2">{cycleLabel(c.reviewCycleId)}</td>
                    <td className="px-4 py-2">
                      <span className="rounded bg-[var(--shell-muted-bg)] px-1.5 py-0.5 text-xs">
                        {t(CLOSURE_STATUS_KEYS[c.closureStatus] ?? c.closureStatus)}
                      </span>
                    </td>
                    <td className="px-4 py-2">{c.closedBy ? String(c.closedBy).slice(0, 8) + "…" : "—"}</td>
                    <td className="px-4 py-2">{c.closedAt ? fmt.date(c.closedAt) : "—"}</td>
                    <td className="px-4 py-2">
                      {c.closureStatus === "open" && (
                        <button onClick={() => handleSetReadyForClosure(c)} disabled={updating !== null} className="ui-link disabled:opacity-50">
                          {t("legal.settings.closureStatusReadyForClosure")}
                        </button>
                      )}
                      {c.closureStatus === "ready_for_closure" && (
                        <button onClick={() => handleClose(c)} disabled={updating !== null} className="text-[var(--status-ok-fg)] hover:underline disabled:opacity-50">
                          {t("legal.settings.closureStatusClosed")}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {cyclesWithoutClosure.map((c) => (
                  <tr key={c.id} className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
                    <td className="px-4 py-2">{c.jurisdictionCode}</td>
                    <td className="px-4 py-2">{c.cycleLabel}</td>
                    <td className="px-4 py-2">
                      <span className="rounded bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-xs">
                        {t("legal.settings.closureStatusOpen")}
                      </span>
                    </td>
                    <td className="px-4 py-2">—</td>
                    <td className="px-4 py-2">—</td>
                    <td className="px-4 py-2">
                      <button onClick={() => handleCreateAndSetReady(c)} disabled={updating !== null} className="ui-link disabled:opacity-50">
                        {t("legal.settings.closureStatusReadyForClosure")}
                      </button>
                    </td>
                  </tr>
                ))}
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
