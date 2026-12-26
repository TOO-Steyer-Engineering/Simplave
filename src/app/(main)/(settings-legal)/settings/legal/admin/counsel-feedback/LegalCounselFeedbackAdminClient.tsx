"use client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

import { useI18n } from "@/i18n/I18nProvider";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import type { CounselFeedbackItem, ExternalReviewCycleItem } from "@/lib/legal/actions";
import { setCounselFeedbackStatus, deriveChangesFromCounselFeedback, saveCounselFeedback } from "@/lib/legal/actions";
import { useState } from "react";

const JURISDICTIONS = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];
const FEEDBACK_TYPES = ["wording_change", "structural_change", "missing_disclosure", "source_concern", "terminology_change", "jurisdictional_risk", "translation_issue", "consistency_issue", "other"] as const;
const FEEDBACK_STATUS_KEYS: Record<string, string> = {
  open: "legal.settings.feedbackStatusOpen",
  accepted_for_change: "legal.settings.feedbackStatusAcceptedForChange",
  implemented: "legal.settings.feedbackStatusImplemented",
  rejected_with_reason: "legal.settings.feedbackStatusRejectedWithReason",
  deferred: "legal.settings.feedbackStatusDeferred",
};

type LegalCounselFeedbackAdminClientProps = {
  feedback: CounselFeedbackItem[];
  cycles: ExternalReviewCycleItem[];
  jurisdictionFilter: string | null;
  cycleFilter: string | null;
  statusFilter: string | null;
  priorityFilter: string | null;
};

export function LegalCounselFeedbackAdminClient({
  feedback,
  cycles,
  jurisdictionFilter,
  cycleFilter,
  statusFilter,
  priorityFilter,
}: LegalCounselFeedbackAdminClientProps) {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [settingStatus, setSettingStatus] = useState<string | null>(null);
  const [deriving, setDeriving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [formCycle, setFormCycle] = useState(cycleFilter ?? cycles[0]?.id ?? "");
  const [formJurisdiction, setFormJurisdiction] = useState(jurisdictionFilter ?? cycles[0]?.jurisdictionCode ?? "DE");
  const [formTitle, setFormTitle] = useState("");
  const [formType, setFormType] = useState("wording_change");
  const [formPriority, setFormPriority] = useState("medium");
  const [formSeverity, setFormSeverity] = useState("warning");

  const setFilter = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`${Routes.legal.admin.counselFeedback}?${params.toString()}`);
  };

  const handleSetStatus = async (feedbackId: string, newStatus: string) => {
    setSettingStatus(feedbackId);
    setError(null);
    try {
      const res = await setCounselFeedbackStatus(feedbackId, newStatus, {
        resolutionNote: newStatus === "rejected_with_reason" ? rejectNote[feedbackId] : undefined,
      });
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setSettingStatus(null);
    }
  };

  const handleDerive = async (feedbackId: string) => {
    setDeriving(feedbackId);
    setError(null);
    try {
      const res = await deriveChangesFromCounselFeedback(feedbackId);
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setDeriving(null);
    }
  };

  const handleCreate = async () => {
    if (!formCycle) return;
    const cycle = cycles.find((c) => c.id === formCycle);
    const j = cycle?.jurisdictionCode ?? formJurisdiction;
    setCreating(true);
    setError(null);
    try {
      const res = await saveCounselFeedback(j, formCycle, {
        title: formTitle || "Feedback",
        feedbackType: formType,
        priority: formPriority,
        severity: formSeverity,
      });
      if (res.ok) {
        router.refresh();
        setFormTitle("");
      } else setError(res.error);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded bg-[var(--status-bad-bg)] p-3 text-sm text-[var(--status-bad-fg)]">
          {error}
        </div>
      )}
      {cycles.length > 0 && (
        <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-4">
          <h3 className="mb-2 font-medium">{t("legal.settings.createFeedback")}</h3>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-xs">{t("legal.settings.externalReviewCycle")}</label>
              <NativeSelect value={formCycle} onChange={(e) => setFormCycle(e.target.value)} className="rounded-lg border px-2 py-1.5 text-sm">
                {cycles.map((c) => (
                  <option key={c.id} value={c.id}>{c.cycleLabel}</option>
                ))}
              </NativeSelect>
            </div>
            <div>
              <label className="mb-1 block text-xs">{t("legal.settings.feedbackType")}</label>
              <NativeSelect value={formType} onChange={(e) => setFormType(e.target.value)} className="rounded-lg border px-2 py-1.5 text-sm">
                {FEEDBACK_TYPES.map((ft) => (
                  <option key={ft} value={ft}>{ft}</option>
                ))}
              </NativeSelect>
            </div>
            <div>
              <label className="mb-1 block text-xs">{t("legal.settings.priority")}</label>
              <NativeSelect value={formPriority} onChange={(e) => setFormPriority(e.target.value)} className="rounded-lg border px-2 py-1.5 text-sm">
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
                <option value="critical">critical</option>
              </NativeSelect>
            </div>
            <div>
              <label className="mb-1 block text-xs">{t("legal.settings.severity")}</label>
              <NativeSelect value={formSeverity} onChange={(e) => setFormSeverity(e.target.value)} className="rounded-lg border px-2 py-1.5 text-sm">
                <option value="info">info</option>
                <option value="warning">warning</option>
                <option value="fail">fail</option>
              </NativeSelect>
            </div>
            <div>
              <label className="mb-1 block text-xs">Title</label>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder={t("legal.settings.adminUi.feedbackTitlePlaceholder")}
                className="rounded-lg border px-2 py-1.5 text-sm"
              />
            </div>
            <Button variant="default" size="sm" onClick={handleCreate} disabled={creating}>
              {creating ? "…" : t("legal.settings.createFeedback")}
            </Button>
          </div>
        </div>
      )}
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
        <div>
          <label className="mb-1 block text-sm font-medium">{t("legal.settings.externalReviewCycle")}</label>
          <NativeSelect
            value={cycleFilter ?? ""}
            onChange={(e) => setFilter("cycle", e.target.value || null)}
            className="rounded-lg border border-input bg-transparent px-3 py-2"
          >
            <option value="">Alle</option>
            {cycles.map((c) => (
              <option key={c.id} value={c.id}>{c.cycleLabel}</option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">{t("legal.settings.feedbackStatus")}</label>
          <NativeSelect
            value={statusFilter ?? ""}
            onChange={(e) => setFilter("status", e.target.value || null)}
            className="rounded-lg border border-input bg-transparent px-3 py-2"
          >
            <option value="">Alle</option>
            <option value="open">open</option>
            <option value="accepted_for_change">accepted_for_change</option>
            <option value="implemented">implemented</option>
            <option value="rejected_with_reason">rejected_with_reason</option>
            <option value="deferred">deferred</option>
          </NativeSelect>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">{t("legal.settings.priority")}</label>
          <NativeSelect
            value={priorityFilter ?? ""}
            onChange={(e) => setFilter("priority", e.target.value || null)}
            className="rounded-lg border border-input bg-transparent px-3 py-2"
          >
            <option value="">Alle</option>
            <option value="low">low</option>
            <option value="medium">medium</option>
            <option value="high">high</option>
            <option value="critical">critical</option>
          </NativeSelect>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.documentKind")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.locale")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.sectionKey")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.feedbackType")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.priority")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.feedbackStatus")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.requiresChange")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.linkedIssue")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.linkedResidualRisk")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {feedback.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
                  Kein Counsel-Feedback
                </td>
              </tr>
            ) : (
              feedback.map((f) => (
                <tr key={f.id} className="border-b border-[var(--shell-border-subtle)]">
                  <td className="px-4 py-2">{f.documentKind ?? "—"}</td>
                  <td className="px-4 py-2">{f.locale ?? "—"}</td>
                  <td className="px-4 py-2">{f.sectionKey ?? "—"}</td>
                  <td className="px-4 py-2">{f.feedbackType}</td>
                  <td className="px-4 py-2">{f.priority}</td>
                  <td className="px-4 py-2">
                    <span className="rounded bg-[var(--shell-muted-bg)] px-1.5 py-0.5 text-xs">
                      {t(FEEDBACK_STATUS_KEYS[f.status] ?? f.status)}
                    </span>
                  </td>
                  <td className="px-4 py-2">{f.requiresChange ? "✓" : "—"}</td>
                  <td className="px-4 py-2">{f.linkedOpenIssueId ? String(f.linkedOpenIssueId).slice(0, 8) + "…" : "—"}</td>
                  <td className="px-4 py-2">{f.linkedResidualRiskId ? String(f.linkedResidualRiskId).slice(0, 8) + "…" : "—"}</td>
                  <td className="px-4 py-2">
                    {f.status === "open" && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => handleSetStatus(f.id, "accepted_for_change")}
                          disabled={settingStatus !== null}
                          className="mr-1 ui-link disabled:opacity-50"
                        >
                          Accept
                        </Button>
                        <span className="text-[var(--shell-text-muted)]">|</span>
                        <input
                          type="text"
                          placeholder={t("legal.settings.resolutionNote")}
                          value={rejectNote[f.id] ?? ""}
                          onChange={(e) => setRejectNote((p) => ({ ...p, [f.id]: e.target.value }))}
                          className="ml-1 w-24 rounded-lg border px-1 py-0.5 text-xs"
                        />
                        <button
                          onClick={() => handleSetStatus(f.id, "rejected_with_reason")}
                          disabled={settingStatus !== null || !rejectNote[f.id]?.trim()}
                          className="ml-1 text-[var(--status-warn-fg)] hover:underline disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {f.status === "accepted_for_change" && (
                      <>
                        <button
                          onClick={() => handleSetStatus(f.id, "implemented")}
                          disabled={settingStatus !== null}
                          className="mr-1 text-[var(--status-ok-fg)] hover:underline disabled:opacity-50"
                        >
                          Implemented
                        </button>
                        <span className="text-[var(--shell-text-muted)]">|</span>
                        <button
                          onClick={() => handleDerive(f.id)}
                          disabled={deriving !== null}
                          className="ml-1 ui-link disabled:opacity-50"
                        >
                          {deriving === f.id ? "…" : t("legal.settings.deriveChangeActions")}
                        </button>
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
