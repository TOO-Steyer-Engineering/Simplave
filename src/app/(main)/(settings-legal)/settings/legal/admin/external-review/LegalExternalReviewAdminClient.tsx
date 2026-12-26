"use client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

import { useI18n } from "@/i18n/I18nProvider";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import type { ExternalReviewCycleItem } from "@/lib/legal/actions";
import { saveExternalReviewCycle } from "@/lib/legal/actions";
import { useState } from "react";

const JURISDICTIONS = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];
const CYCLE_STATUSES = ["draft", "sent_for_review", "feedback_received", "resolution_in_progress", "resolved", "closed"] as const;
const CYCLE_STATUS_KEYS: Record<string, string> = {
  draft: "legal.settings.cycleStatusDraft",
  sent_for_review: "legal.settings.cycleStatusSentForReview",
  feedback_received: "legal.settings.cycleStatusFeedbackReceived",
  resolution_in_progress: "legal.settings.cycleStatusResolutionInProgress",
  resolved: "legal.settings.cycleStatusResolved",
  closed: "legal.settings.cycleStatusClosed",
};

type LegalExternalReviewAdminClientProps = {
  cycles: ExternalReviewCycleItem[];
  jurisdictionFilter: string | null;
};

export function LegalExternalReviewAdminClient({
  cycles,
  jurisdictionFilter,
}: LegalExternalReviewAdminClientProps) {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formJurisdiction, setFormJurisdiction] = useState(jurisdictionFilter ?? "DE");
  const [formLabel, setFormLabel] = useState("");
  const [formStatus, setFormStatus] = useState("draft");
  const [formCounselName, setFormCounselName] = useState("");
  const [formCounselFirm, setFormCounselFirm] = useState("");
  const [updatingCycle, setUpdatingCycle] = useState<string | null>(null);

  const setFilter = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`${Routes.legal.admin.externalReview}?${params.toString()}`);
  };

  const handleCreate = async () => {
    setCreating(true);
    setError(null);
    try {
      const res = await saveExternalReviewCycle(formJurisdiction, {
        cycleLabel: formLabel || `Cycle ${new Date().toISOString().slice(0, 10)}`,
        cycleStatus: formStatus,
        externalCounselName: formCounselName || null,
        externalCounselFirm: formCounselFirm || null,
      });
      if (res.ok) {
        router.refresh();
        setFormLabel("");
        setFormCounselName("");
        setFormCounselFirm("");
      } else setError(res.error);
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateStatus = async (cycleId: string, newStatus: string) => {
    setUpdatingCycle(cycleId);
    setError(null);
    const c = cycles.find((x) => x.id === cycleId);
    if (!c) return;
    try {
      const res = await saveExternalReviewCycle(c.jurisdictionCode, {
        id: cycleId,
        cycleLabel: c.cycleLabel,
        cycleStatus: newStatus,
        externalCounselName: c.externalCounselName ?? undefined,
        externalCounselFirm: c.externalCounselFirm ?? undefined,
      });
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setUpdatingCycle(null);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded bg-[var(--status-bad-bg)] p-3 text-sm text-[var(--status-bad-fg)]">
          {error}
        </div>
      )}
      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-4">
        <h3 className="mb-2 font-medium">{t("legal.settings.createReviewCycle")}</h3>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs">{t("legal.settings.jurisdiction")}</label>
            <NativeSelect
              value={formJurisdiction}
              onChange={(e) => setFormJurisdiction(e.target.value)}
              className="rounded-lg border px-2 py-1.5 text-sm"
            >
              {JURISDICTIONS.map((j) => (
                <option key={j} value={j}>{j}</option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label className="mb-1 block text-xs">{t("legal.settings.externalReviewCycle")}</label>
            <input
              type="text"
              value={formLabel}
              onChange={(e) => setFormLabel(e.target.value)}
              placeholder={t("legal.settings.adminUi.reviewCyclePlaceholder")}
              className="rounded-lg border px-2 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs">{t("legal.settings.cycleStatus")}</label>
            <NativeSelect value={formStatus} onChange={(e) => setFormStatus(e.target.value)} className="rounded-lg border px-2 py-1.5 text-sm">
              {CYCLE_STATUSES.map((s) => (
                <option key={s} value={s}>{t(CYCLE_STATUS_KEYS[s])}</option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label className="mb-1 block text-xs">{t("legal.settings.externalCounselName")}</label>
            <input
              type="text"
              value={formCounselName}
              onChange={(e) => setFormCounselName(e.target.value)}
              placeholder={t("legal.settings.adminUi.counselNamePlaceholder")}
              className="rounded-lg border px-2 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs">{t("legal.settings.externalCounselFirm")}</label>
            <input
              type="text"
              value={formCounselFirm}
              onChange={(e) => setFormCounselFirm(e.target.value)}
              placeholder={t("legal.settings.adminUi.counselFirmPlaceholder")}
              className="rounded-lg border px-2 py-1.5 text-sm"
            />
          </div>
          <Button variant="default" size="sm" onClick={handleCreate} disabled={creating}>
            {creating ? "…" : t("legal.settings.createReviewCycle")}
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap gap-4">
        <div>
          <label className="mb-1 block text-sm font-medium">{t("legal.settings.jurisdiction")}</label>
          <NativeSelect
            value={jurisdictionFilter ?? ""}
            onChange={(e) => setFilter("jurisdiction", e.target.value || null)}
            className="rounded-lg border border-input bg-transparent px-3 py-2"
          >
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
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.cycleStatus")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.externalCounselName")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.externalCounselFirm")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.linkedHandoverSnapshot")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {cycles.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
                  {t("legal.settings.adminUi.noReviewCycles")}
                </td>
              </tr>
            ) : (
              cycles.map((c) => (
                <tr key={c.id} className="border-b border-[var(--shell-border-subtle)]">
                  <td className="px-4 py-2">{c.jurisdictionCode}</td>
                  <td className="px-4 py-2">{c.cycleLabel}</td>
                  <td className="px-4 py-2">
                    <NativeSelect
                      value={c.cycleStatus}
                      onChange={(e) => handleUpdateStatus(c.id, e.target.value)}
                      disabled={updatingCycle === c.id}
                      className="rounded-lg border bg-transparent px-1 py-0.5 text-xs disabled:opacity-50"
                    >
                      {CYCLE_STATUSES.map((s) => (
                        <option key={s} value={s}>{t(CYCLE_STATUS_KEYS[s])}</option>
                      ))}
                    </NativeSelect>
                  </td>
                  <td className="px-4 py-2">{c.externalCounselName ?? "—"}</td>
                  <td className="px-4 py-2">{c.externalCounselFirm ?? "—"}</td>
                  <td className="px-4 py-2">{c.handoverSnapshotId ? String(c.handoverSnapshotId).slice(0, 8) + "…" : "—"}</td>
                  <td className="px-4 py-2">
                    <Link href={`${Routes.legal.admin.counselFeedback}?jurisdiction=${c.jurisdictionCode}&cycle=${c.id}`} className="ui-link">
                      {t("legal.settings.counselFeedback")}
                    </Link>
                    {" · "}
                    <Link href={`${Routes.legal.admin.postReviewRevisions}?jurisdiction=${c.jurisdictionCode}&cycle=${c.id}`} className="ui-link">
                      {t("legal.settings.postReviewRevisions")}
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
