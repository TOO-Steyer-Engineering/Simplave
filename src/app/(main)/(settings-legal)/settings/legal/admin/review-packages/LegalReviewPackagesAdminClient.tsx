"use client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

import { useState } from "react";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useI18n } from "@/i18n/I18nProvider";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { createLegalReviewFreezeSnapshot } from "@/lib/legal/actions";
import type { LegalReviewPackage, HandoverStatusItem, JurisdictionSignoffItem, ResidualRiskItem } from "@/lib/legal/actions";

type FreezeSnapshot = {
  id: string;
  jurisdiction_code: string;
  snapshot_label: string;
  created_at: string;
};

type LegalReviewPackagesAdminClientProps = {
  packages: LegalReviewPackage[];
  freezeSnapshots: FreezeSnapshot[];
  handoverByJur: Record<string, HandoverStatusItem>;
  signoffs: JurisdictionSignoffItem[];
  residualRisksByJur: Record<string, ResidualRiskItem[]>;
};

const RELEASE_STATUS_KEYS: Record<string, string> = {
  not_ready: "legal.settings.releaseReadinessNotReady",
  partially_ready: "legal.settings.releaseReadinessPartiallyReady",
  ready_for_legal_review: "legal.settings.releaseReadinessReadyForLegalReview",
};

export function LegalReviewPackagesAdminClient({
  packages,
  freezeSnapshots,
  handoverByJur,
  signoffs,
  residualRisksByJur,
}: LegalReviewPackagesAdminClientProps) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();
  const [selectedJurisdiction, setSelectedJurisdiction] = useState(
    packages[0]?.jurisdictionCode ?? ""
  );
  const [snapshotLabel, setSnapshotLabel] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pkg = packages.find((p) => p.jurisdictionCode === selectedJurisdiction);
  const jurSnapshots = freezeSnapshots.filter((s) => s.jurisdiction_code === selectedJurisdiction);
  const handover = handoverByJur[selectedJurisdiction];
  const jurSignoffs = signoffs.filter((s) => s.jurisdictionCode === selectedJurisdiction);
  const jurRisks = residualRisksByJur[selectedJurisdiction] ?? [];

  const handleCreateFreeze = async () => {
    if (!snapshotLabel.trim()) return;
    setCreating(true);
    setError(null);
    const res = await createLegalReviewFreezeSnapshot(
      selectedJurisdiction,
      snapshotLabel.trim()
    );
    setCreating(false);
    if (res.ok) {
      setSnapshotLabel("");
      window.location.reload();
    } else {
      setError(res.error);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <div>
          <label className="mb-1 block text-sm font-medium">
            {t("legal.settings.jurisdiction")}
          </label>
          <NativeSelect
            value={selectedJurisdiction}
            onChange={(e) => setSelectedJurisdiction(e.target.value)}
            className="rounded-lg border border-input bg-transparent px-3 py-2"
          >
            {packages.map((p) => (
              <option key={p.jurisdictionCode} value={p.jurisdictionCode}>
                {p.jurisdictionCode}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {pkg && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
              <h3 className="mb-2 font-medium">{t("legal.settings.admin.publisher")}</h3>
              <p className="text-sm">
                {pkg.publisherProfileComplete ? (
                  <span className="text-[var(--status-ok-fg)]">
                    {t("legal.settings.completenessComplete")}
                  </span>
                ) : (
                  <span className="text-[var(--status-warn-fg)]">
                    {t("legal.settings.completenessMissing")}
                  </span>
                )}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
              <h3 className="mb-2 font-medium">{t("legal.settings.releaseReadiness")}</h3>
              <span
                className={`rounded px-1.5 py-0.5 text-xs ${
                  pkg.releaseReadinessStatus === "ready_for_legal_review"
                    ? "ui-status ui-status--ok"
                    : pkg.releaseReadinessStatus === "partially_ready"
                      ? "ui-status ui-status--warn"
                      : "ui-status ui-status--bad"
                }`}
              >
                {t(RELEASE_STATUS_KEYS[pkg.releaseReadinessStatus] ?? pkg.releaseReadinessStatus)}
              </span>
            </div>
            <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
              <h3 className="mb-2 font-medium">{t("legal.settings.sourceTraceability")}</h3>
              <p className="text-sm">{t("legal.settings.adminUi.sourcesCount", { count: pkg.sources.length })}</p>
            </div>
            {handover && (
              <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
                <h3 className="mb-2 font-medium">{t("legal.settings.handover")}</h3>
                <p className="text-sm">
                  {t("legal.settings.handoverStatus")}: {handover.handoverStatus}
                </p>
                <p className="text-xs text-[var(--shell-text-secondary)]">
                  {t("legal.settings.requiredSignoffsApproved")}: {handover.requiredSignoffsApproved ? "✓" : "✗"}
                </p>
              </div>
            )}
            {jurSignoffs.length > 0 && (
              <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
                <h3 className="mb-2 font-medium">{t("legal.settings.signoffs")}</h3>
                <ul className="space-y-1 text-sm">
                  {jurSignoffs.map((s) => (
                    <li key={s.signoffRole}>
                      {s.signoffRole}: {s.signoffStatus}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {jurRisks.length > 0 && (
              <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
                <h3 className="mb-2 font-medium">{t("legal.settings.residualRisks")}</h3>
                <p className="text-sm">
                  {t("legal.settings.adminUi.residualRisksSummary", {
                    open: jurRisks.filter((r) => r.status === "open").length,
                    total: jurRisks.length,
                  })}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
            <h3 className="mb-2 font-medium">{t("legal.settings.openIssues")}</h3>
            {pkg.openIssues.length === 0 ? (
              <p className="text-sm text-[var(--status-ok-fg)]">
                {t("legal.settings.adminUi.noOpenIssues")}
              </p>
            ) : (
              <ul className="list-inside list-disc space-y-1 text-sm">
                {pkg.openIssues.map((issue, i) => (
                  <li key={i} className="text-[var(--status-warn-fg)]">
                    {issue}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
            <h3 className="mb-2 font-medium">
              {t("legal.settings.sectionCompleteness")} {t("legal.settings.adminUi.sectionCompletenessDocuments")}
            </h3>
            <div className="space-y-2">
              {pkg.documents.map((doc) => (
                <div key={doc.documentKind} className="text-sm">
                  <span className="font-medium">{doc.documentKind}:</span>{" "}
                  {t("legal.settings.adminUi.sectionCount", { count: doc.sectionCompleteness.length })}
                  {doc.sectionCompleteness.some((s) => s.missingSource) && (
                    <span className="ml-2 text-[var(--status-warn-fg)]">
                      ({t("legal.settings.missingSources")})
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
            <h3 className="mb-2 font-medium">{t("legal.settings.freezeSnapshot")}</h3>
            <div className="mb-3 flex flex-wrap gap-2">
              <input
                type="text"
                value={snapshotLabel}
                onChange={(e) => setSnapshotLabel(e.target.value)}
                placeholder={t("legal.settings.adminUi.snapshotLabelPlaceholder")}
                className="min-w-0 flex-1 rounded-lg border border-input px-2 py-1 text-sm dark:bg-gray-800"
              />
              <Button variant="default" size="sm" onClick={handleCreateFreeze} disabled={creating || !snapshotLabel.trim()}>
                {t("legal.settings.createFreezeSnapshot")}
              </Button>
            </div>
            {error && <p className="mb-2 text-sm text-[var(--status-bad-fg)]">{error}</p>}
            {jurSnapshots.length > 0 ? (
              <ul className="space-y-1 text-sm">
                {jurSnapshots.map((s) => (
                  <li key={s.id}>
                    {s.snapshot_label} – {fmt.dateTime(s.created_at)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--shell-text-muted)]">{t("legal.settings.adminUi.noFreezeSnapshots")}</p>
            )}
          </div>

          <div className="flex gap-4">
            <Link
              href={Routes.legal.admin.sources}
              className="ui-link"
            >
              → {t("legal.settings.admin.sources")}
            </Link>
            <Link
              href={Routes.legal.admin.documents}
              className="ui-link"
            >
              → {t("legal.settings.admin.documents")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
