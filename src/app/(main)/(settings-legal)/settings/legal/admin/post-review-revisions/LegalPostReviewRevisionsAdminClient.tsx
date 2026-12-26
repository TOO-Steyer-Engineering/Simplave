"use client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

import { useI18n } from "@/i18n/I18nProvider";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import type { PostReviewRevisionItem, ExternalReviewCycleItem } from "@/lib/legal/actions";
import { savePostReviewRevision } from "@/lib/legal/actions";
import { useState } from "react";

const JURISDICTIONS = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];
const REVISION_STATUSES = ["drafting", "qa_required", "re_frozen", "re_handover_ready", "re_handed_over"] as const;
const REVISION_STATUS_KEYS: Record<string, string> = {
  drafting: "legal.settings.revisionStatusDrafting",
  qa_required: "legal.settings.revisionStatusQaRequired",
  re_frozen: "legal.settings.revisionStatusReFrozen",
  re_handover_ready: "legal.settings.revisionStatusReHandoverReady",
  re_handed_over: "legal.settings.revisionStatusReHandedOver",
};

type LegalPostReviewRevisionsAdminClientProps = {
  revisions: PostReviewRevisionItem[];
  cycles: ExternalReviewCycleItem[];
  jurisdictionFilter: string | null;
  cycleFilter: string | null;
};

export function LegalPostReviewRevisionsAdminClient({
  revisions,
  cycles,
  jurisdictionFilter,
  cycleFilter,
}: LegalPostReviewRevisionsAdminClientProps) {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formJurisdiction, setFormJurisdiction] = useState(jurisdictionFilter ?? "DE");
  const [formCycle, setFormCycle] = useState(cycleFilter ?? cycles[0]?.id ?? "");
  const [formLabel, setFormLabel] = useState("");
  const [formStatus, setFormStatus] = useState("drafting");
  const [updating, setUpdating] = useState<string | null>(null);

  const setFilter = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`${Routes.legal.admin.postReviewRevisions}?${params.toString()}`);
  };

  const handleCreate = async () => {
    if (!formCycle) return;
    setCreating(true);
    setError(null);
    try {
      const res = await savePostReviewRevision(formJurisdiction, formCycle, {
        revisionLabel: formLabel || `Revision ${new Date().toISOString().slice(0, 10)}`,
        revisionStatus: formStatus,
      });
      if (res.ok) {
        router.refresh();
        setFormLabel("");
      } else setError(res.error);
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateStatus = async (rev: PostReviewRevisionItem, newStatus: string) => {
    setUpdating(rev.id);
    setError(null);
    try {
      const res = await savePostReviewRevision(rev.jurisdictionCode, rev.reviewCycleId, {
        id: rev.id,
        revisionLabel: rev.revisionLabel,
        revisionStatus: newStatus,
      });
      if (res.ok) router.refresh();
      else setError(res.error);
    } finally {
      setUpdating(null);
    }
  };

  const cycleLabel = (id: string) => cycles.find((c) => c.id === id)?.cycleLabel ?? id.slice(0, 8);

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded bg-[var(--status-bad-bg)] p-3 text-sm text-[var(--status-bad-fg)]">
          {error}
        </div>
      )}
      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-4">
        <h3 className="mb-2 font-medium">{t("legal.settings.createPostReviewRevision")}</h3>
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
            <NativeSelect
              value={formCycle}
              onChange={(e) => setFormCycle(e.target.value)}
              className="rounded-lg border px-2 py-1.5 text-sm"
            >
              <option value="">—</option>
              {cycles.map((c) => (
                <option key={c.id} value={c.id}>{c.cycleLabel}</option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label className="mb-1 block text-xs">{t("legal.settings.version")}</label>
            <input
              type="text"
              value={formLabel}
              onChange={(e) => setFormLabel(e.target.value)}
              placeholder={t("legal.settings.adminUi.revisionPlaceholder")}
              className="rounded-lg border px-2 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs">{t("legal.settings.revisionStatus")}</label>
            <NativeSelect value={formStatus} onChange={(e) => setFormStatus(e.target.value)} className="rounded-lg border px-2 py-1.5 text-sm">
              {REVISION_STATUSES.map((s) => (
                <option key={s} value={s}>{t(REVISION_STATUS_KEYS[s])}</option>
              ))}
            </NativeSelect>
          </div>
          <Button variant="default" size="sm" onClick={handleCreate} disabled={creating || !formCycle}>
            {creating ? "…" : t("legal.settings.createPostReviewRevision")}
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
      </div>

      <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.jurisdiction")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.externalReviewCycle")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.version")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.revisionStatus")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.freezeSnapshot")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.linkedHandoverSnapshot")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {revisions.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
                  {t("legal.settings.adminUi.noPostReviewRevisions")}
                </td>
              </tr>
            ) : (
              revisions.map((r) => (
                <tr key={r.id} className="border-b border-[var(--shell-border-subtle)]">
                  <td className="px-4 py-2">{r.jurisdictionCode}</td>
                  <td className="px-4 py-2">{cycleLabel(r.reviewCycleId)}</td>
                  <td className="px-4 py-2">{r.revisionLabel}</td>
                  <td className="px-4 py-2">
                    <NativeSelect
                      value={r.revisionStatus}
                      onChange={(e) => handleUpdateStatus(r, e.target.value)}
                      disabled={updating === r.id}
                      className="rounded-lg border bg-transparent px-1 py-0.5 text-xs disabled:opacity-50"
                    >
                      {REVISION_STATUSES.map((s) => (
                        <option key={s} value={s}>{t(REVISION_STATUS_KEYS[s])}</option>
                      ))}
                    </NativeSelect>
                  </td>
                  <td className="px-4 py-2">{r.freezeSnapshotId ? String(r.freezeSnapshotId).slice(0, 8) + "…" : "—"}</td>
                  <td className="px-4 py-2">{r.handoverSnapshotId ? String(r.handoverSnapshotId).slice(0, 8) + "…" : "—"}</td>
                  <td className="px-4 py-2">
                    <Link href={`${Routes.legal.admin.reviewPackages}?jurisdiction=${r.jurisdictionCode}`} className="ui-link">
                      {t("legal.settings.reviewPackage")}
                    </Link>
                    {" · "}
                    <Link href={`${Routes.legal.admin.handover}`} className="ui-link">
                      {t("legal.settings.handover")}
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
