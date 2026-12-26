"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useI18n } from "@/i18n/I18nProvider";
import { useRouter, useSearchParams } from "next/navigation";
import { Routes } from "@/lib/routes";
import type { ReleaseRiskAcceptanceItem, ResidualRiskItem } from "@/lib/legal/actions";
import { saveReleaseRiskAcceptance } from "@/lib/legal/actions";
import { useState } from "react";

const JURISDICTIONS = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];
const ACCEPTANCE_STATUS_KEYS: Record<string, string> = {
  open: "legal.settings.acceptanceStatusOpen",
  accepted_for_release: "legal.settings.acceptanceStatusAcceptedForRelease",
  unresolved_blocking: "legal.settings.acceptanceStatusUnresolvedBlocking",
  resolved: "legal.settings.acceptanceStatusResolved",
};

type LegalReleaseRisksAdminClientProps = {
  acceptances: ReleaseRiskAcceptanceItem[];
  residualRisks: ResidualRiskItem[];
  jurisdictionFilter: string | null;
  statusFilter: string | null;
};

export function LegalReleaseRisksAdminClient({
  acceptances,
  residualRisks,
  jurisdictionFilter,
  statusFilter,
}: LegalReleaseRisksAdminClientProps) {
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
    router.push(`${Routes.legal.admin.releaseRisks}?${params.toString()}`);
  };

  const riskTitle = (id: string) => residualRisks.find((r) => r.id === id)?.title ?? id.slice(0, 8);

  const handleSetStatus = async (acc: ReleaseRiskAcceptanceItem, newStatus: string) => {
    setUpdating(acc.id);
    setError(null);
    try {
      const res = await saveReleaseRiskAcceptance(acc.jurisdictionCode, acc.residualRiskId, {
        id: acc.id,
        acceptanceStatus: newStatus,
      });
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setUpdating(null);
    }
  };

  const handleCreateAcceptance = async (risk: ResidualRiskItem, status: string) => {
    setUpdating(risk.id);
    setError(null);
    try {
      const res = await saveReleaseRiskAcceptance(risk.jurisdictionCode, risk.id, {
        acceptanceStatus: status,
      });
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setUpdating(null);
    }
  };

  const risksWithoutAcceptance = residualRisks.filter((r) => !acceptances.some((a) => a.residualRiskId === r.id));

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
        <div>
          <label className="mb-1 block text-sm font-medium">{t("legal.settings.acceptanceStatus")}</label>
          <NativeSelect value={statusFilter ?? ""} onChange={(e) => setFilter("status", e.target.value || null)} className="rounded-lg border border-input bg-transparent px-3 py-2">
            <option value="">Alle</option>
            <option value="open">open</option>
            <option value="accepted_for_release">accepted_for_release</option>
            <option value="unresolved_blocking">unresolved_blocking</option>
            <option value="resolved">resolved</option>
          </NativeSelect>
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.jurisdiction")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.residualRisks")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.acceptanceStatus")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.blocksRelease")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.acceptedBy")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.acceptedAt")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {acceptances.map((a) => (
              <tr key={a.id} className="border-b border-[var(--shell-border-subtle)]">
                <td className="px-4 py-2">{a.jurisdictionCode}</td>
                <td className="px-4 py-2">{riskTitle(a.residualRiskId)}</td>
                <td className="px-4 py-2">
                  <span className="rounded bg-[var(--shell-muted-bg)] px-1.5 py-0.5 text-xs">
                    {t(ACCEPTANCE_STATUS_KEYS[a.acceptanceStatus] ?? a.acceptanceStatus)}
                  </span>
                </td>
                <td className="px-4 py-2">{a.blocksRelease ? "✓" : "—"}</td>
                <td className="px-4 py-2">{a.acceptedBy ? String(a.acceptedBy).slice(0, 8) + "…" : "—"}</td>
                <td className="px-4 py-2">{a.acceptedAt ? fmt.date(a.acceptedAt) : "—"}</td>
                <td className="px-4 py-2">
                  {a.acceptanceStatus === "open" && (
                    <>
                      <button onClick={() => handleSetStatus(a, "accepted_for_release")} disabled={updating !== null} className="mr-1 text-[var(--status-ok-fg)] hover:underline disabled:opacity-50">
                        {t("legal.settings.acceptanceStatusAcceptedForRelease")}
                      </button>
                      <span className="text-[var(--shell-text-muted)]">|</span>
                      <button onClick={() => handleSetStatus(a, "unresolved_blocking")} disabled={updating !== null} className="ml-1 text-[var(--status-warn-fg)] hover:underline disabled:opacity-50">
                        {t("legal.settings.acceptanceStatusUnresolvedBlocking")}
                      </button>
                    </>
                  )}
                  {a.acceptanceStatus !== "resolved" && a.acceptanceStatus !== "open" && (
                    <button onClick={() => handleSetStatus(a, "resolved")} disabled={updating !== null} className="ui-link disabled:opacity-50">
                      {t("legal.settings.acceptanceStatusResolved")}
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {risksWithoutAcceptance.map((r) => (
              <tr key={r.id} className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
                <td className="px-4 py-2">{r.jurisdictionCode}</td>
                <td className="px-4 py-2">{r.title}</td>
                <td className="px-4 py-2">
                  <span className="rounded bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-xs">
                    {t("legal.settings.acceptanceStatusOpen")}
                  </span>
                </td>
                <td className="px-4 py-2">—</td>
                <td className="px-4 py-2">—</td>
                <td className="px-4 py-2">—</td>
                <td className="px-4 py-2">
                  <button onClick={() => handleCreateAcceptance(r, "accepted_for_release")} disabled={updating !== null} className="mr-1 text-[var(--status-ok-fg)] hover:underline disabled:opacity-50">
                    {t("legal.settings.acceptanceStatusAcceptedForRelease")}
                  </button>
                  <span className="text-[var(--shell-text-muted)]">|</span>
                  <button onClick={() => handleCreateAcceptance(r, "unresolved_blocking")} disabled={updating !== null} className="ml-1 text-[var(--status-warn-fg)] hover:underline disabled:opacity-50">
                    {t("legal.settings.acceptanceStatusUnresolvedBlocking")}
                  </button>
                </td>
              </tr>
            ))}
            {acceptances.length === 0 && risksWithoutAcceptance.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
                  {t("legal.settings.adminUi.noResidualRisks")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
