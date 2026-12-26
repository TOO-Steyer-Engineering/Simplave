"use client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useI18n } from "@/i18n/I18nProvider";
import { useRouter, useSearchParams } from "next/navigation";
import { Routes } from "@/lib/routes";
import type { DecisionLogItem } from "@/lib/legal/actions";
import { saveLegalDecisionLogEntry } from "@/lib/legal/actions";
import { useState } from "react";

const JURISDICTIONS = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];
const DECISION_TYPES = ["feedback_resolution", "risk_acceptance", "risk_rejection", "issue_disposition", "handover_approval", "post_review_release_decision", "release_approval", "release_block"];
const DECISION_STATUS_KEYS: Record<string, string> = {
  draft: "legal.settings.decisionStatusDraft",
  approved: "legal.settings.decisionStatusApproved",
  rejected: "legal.settings.decisionStatusRejected",
  recorded: "legal.settings.decisionStatusRecorded",
};

type LegalDecisionsAdminClientProps = {
  decisions: DecisionLogItem[];
  jurisdictionFilter: string | null;
  typeFilter: string | null;
  statusFilter: string | null;
};

export function LegalDecisionsAdminClient({
  decisions,
  jurisdictionFilter,
  typeFilter,
  statusFilter,
}: LegalDecisionsAdminClientProps) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [formJurisdiction, setFormJurisdiction] = useState(jurisdictionFilter ?? "DE");
  const [formType, setFormType] = useState("feedback_resolution");
  const [formStatus, setFormStatus] = useState("draft");
  const [formTitle, setFormTitle] = useState("");

  const setFilter = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`${Routes.legal.admin.decisions}?${params.toString()}`);
  };

  const handleCreate = async () => {
    setCreating(true);
    setError(null);
    try {
      const res = await saveLegalDecisionLogEntry(formJurisdiction, {
        decisionType: formType,
        decisionStatus: formStatus,
        decisionTitle: formTitle || "Decision",
      });
      if (res.ok) {
        router.refresh();
        setFormTitle("");
      } else setError(res.error);
    } finally {
      setCreating(false);
    }
  };

  const handleApprove = async (d: DecisionLogItem) => {
    setError(null);
    const res = await saveLegalDecisionLogEntry(d.jurisdictionCode, {
      id: d.id,
      decisionType: d.decisionType,
      decisionStatus: "approved",
      decisionTitle: d.decisionTitle,
    });
    if (res.ok) router.refresh();
    else setError(res.error);
  };

  const handleReject = async (d: DecisionLogItem) => {
    setError(null);
    const res = await saveLegalDecisionLogEntry(d.jurisdictionCode, {
      id: d.id,
      decisionType: d.decisionType,
      decisionStatus: "rejected",
      decisionTitle: d.decisionTitle,
    });
    if (res.ok) router.refresh();
    else setError(res.error);
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded bg-[var(--status-bad-bg)] p-3 text-sm text-[var(--status-bad-fg)]">
          {error}
        </div>
      )}
      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-4">
        <h3 className="mb-2 font-medium">{t("common.create")} {t("legal.settings.decisions")}</h3>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs">{t("legal.settings.jurisdiction")}</label>
            <NativeSelect value={formJurisdiction} onChange={(e) => setFormJurisdiction(e.target.value)} className="rounded-lg border px-2 py-1.5 text-sm">
              {JURISDICTIONS.map((j) => (
                <option key={j} value={j}>{j}</option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label className="mb-1 block text-xs">{t("legal.settings.decisionType")}</label>
            <NativeSelect value={formType} onChange={(e) => setFormType(e.target.value)} className="rounded-lg border px-2 py-1.5 text-sm">
              {DECISION_TYPES.map((dt) => (
                <option key={dt} value={dt}>{dt}</option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label className="mb-1 block text-xs">{t("legal.settings.decisionStatus")}</label>
            <NativeSelect value={formStatus} onChange={(e) => setFormStatus(e.target.value)} className="rounded-lg border px-2 py-1.5 text-sm">
              <option value="draft">{t("legal.settings.decisionStatusDraft")}</option>
              <option value="approved">{t("legal.settings.decisionStatusApproved")}</option>
              <option value="rejected">{t("legal.settings.decisionStatusRejected")}</option>
              <option value="recorded">{t("legal.settings.decisionStatusRecorded")}</option>
            </NativeSelect>
          </div>
          <div>
            <label className="mb-1 block text-xs">Title</label>
            <input type="text" value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder={t("legal.settings.adminUi.decisionTitlePlaceholder")} className="rounded-lg border px-2 py-1.5 text-sm" />
          </div>
          <Button variant="default" size="sm" onClick={handleCreate} disabled={creating}>
            {creating ? "…" : t("common.create")}
          </Button>
        </div>
      </div>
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
          <label className="mb-1 block text-sm font-medium">{t("legal.settings.decisionType")}</label>
          <NativeSelect value={typeFilter ?? ""} onChange={(e) => setFilter("type", e.target.value || null)} className="rounded-lg border border-input bg-transparent px-3 py-2">
            <option value="">Alle</option>
            {DECISION_TYPES.map((dt) => (
              <option key={dt} value={dt}>{dt}</option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">{t("legal.settings.decisionStatus")}</label>
          <NativeSelect value={statusFilter ?? ""} onChange={(e) => setFilter("status", e.target.value || null)} className="rounded-lg border border-input bg-transparent px-3 py-2">
            <option value="">Alle</option>
            <option value="draft">draft</option>
            <option value="approved">approved</option>
            <option value="rejected">rejected</option>
            <option value="recorded">recorded</option>
          </NativeSelect>
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.jurisdiction")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.decisionType")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.decisionStatus")}</th>
              <th className="px-4 py-2 text-left font-medium">Title</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.decidedBy")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.decidedAt")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {decisions.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
                  {t("legal.settings.adminUi.noDecisions")}
                </td>
              </tr>
            ) : (
              decisions.map((d) => (
                <tr key={d.id} className="border-b border-[var(--shell-border-subtle)]">
                  <td className="px-4 py-2">{d.jurisdictionCode}</td>
                  <td className="px-4 py-2">{d.decisionType}</td>
                  <td className="px-4 py-2">
                    <span className="rounded bg-[var(--shell-muted-bg)] px-1.5 py-0.5 text-xs">
                      {t(DECISION_STATUS_KEYS[d.decisionStatus] ?? d.decisionStatus)}
                    </span>
                  </td>
                  <td className="px-4 py-2">{d.decisionTitle}</td>
                  <td className="px-4 py-2">{d.decidedBy ? String(d.decidedBy).slice(0, 8) + "…" : "—"}</td>
                  <td className="px-4 py-2">{d.decidedAt ? fmt.date(d.decidedAt) : "—"}</td>
                  <td className="px-4 py-2">
                    {d.decisionStatus === "draft" && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => handleApprove(d)} className="mr-1 text-[var(--status-ok-fg)] hover:underline">Approve</Button>
                        <span className="text-[var(--shell-text-muted)]">|</span>
                        <button onClick={() => handleReject(d)} className="ml-1 text-[var(--status-warn-fg)] hover:underline">Reject</button>
                      </>
                    )}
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
