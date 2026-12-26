"use client";
import { Button } from "@/components/ui/button";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";
import {
  validateDocumentForPublish,
  publishLegalDocumentVersion,
  markLegalDocumentVersionForReview,
  approveLegalDocumentVersionReview,
  archiveLegalDocumentVersion,
} from "@/lib/legal/actions";
import type { PublishCheckResult } from "@/lib/legal/validate-publish";

type LegalDocumentPublishPanelProps = {
  documentId: string;
  jurisdictionCode: string;
  documentKind: string;
  currentVersionId: string | null;
  currentVersionStatus: string | null;
  lastPublishCheckResult: PublishCheckResult | null;
};

export function LegalDocumentPublishPanel({
  documentId,
  jurisdictionCode,
  documentKind,
  currentVersionId,
  currentVersionStatus,
  lastPublishCheckResult,
}: LegalDocumentPublishPanelProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [result, setResult] = useState<PublishCheckResult | null>(lastPublishCheckResult);
  const [loading, setLoading] = useState(false);
  const [publishLoading, setPublishLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleMoveToReview = async () => {
    if (!currentVersionId || currentVersionStatus !== "draft") return;
    setActionLoading(true);
    setError(null);
    try {
      const res = await markLegalDocumentVersionForReview(currentVersionId, null);
      if (res.ok) router.refresh();
      else setError(res.error ?? "Failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleApproveReview = async () => {
    if (!currentVersionId) return;
    if (currentVersionStatus !== "draft" && currentVersionStatus !== "review") return;
    setActionLoading(true);
    setError(null);
    try {
      const res = await approveLegalDocumentVersionReview(currentVersionId);
      if (res.ok) router.refresh();
      else setError(res.error ?? "Failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleArchive = async () => {
    if (!currentVersionId) return;
    setActionLoading(true);
    setError(null);
    try {
      const res = await archiveLegalDocumentVersion(currentVersionId);
      if (res.ok) router.refresh();
      else setError(res.error ?? "Failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleValidate = async () => {
    if (!currentVersionId) return;
    setLoading(true);
    setError(null);
    try {
      const r = await validateDocumentForPublish(
        currentVersionId,
        jurisdictionCode,
        documentKind
      );
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Validation failed");
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!currentVersionId || !result?.isPublishable) return;
    setPublishLoading(true);
    setError(null);
    try {
      const res = await publishLegalDocumentVersion(
        currentVersionId,
        jurisdictionCode,
        documentKind
      );
      if (res.ok) {
        setResult(null);
        window.location.reload();
      } else {
        setError(res.error ?? "Publish failed");
        if (res.publishCheckResult) setResult(res.publishCheckResult);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publish failed");
    } finally {
      setPublishLoading(false);
    }
  };

  const canPublish = result?.isPublishable === true;
  const hasChecked = result != null;

  return (
    <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <h3 className="mb-3 text-lg font-medium">{t("legal.settings.publishCheck.title")}</h3>
      {error && (
        <p className="mb-2 text-sm text-[var(--status-bad-fg)]">{error}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {currentVersionStatus === "draft" && (
          <Button variant="outline" size="sm" type="button" onClick={handleMoveToReview} disabled={actionLoading || !currentVersionId}>
            {actionLoading ? "…" : t("legal.settings.moveToReview")}
          </Button>
        )}
        {(currentVersionStatus === "draft" || currentVersionStatus === "review") && (
          <button
            type="button"
            onClick={handleApproveReview}
            disabled={actionLoading || !currentVersionId}
            className="rounded bg-[var(--status-ok-bg)] px-3 py-1.5 text-sm font-medium text-[var(--status-ok-fg)] hover:bg-[var(--status-ok-bg)] disabled:opacity-50"
          >
            {actionLoading ? "…" : t("legal.settings.approveReview")}
          </button>
        )}
        <button
          type="button"
          onClick={handleValidate}
          disabled={loading || !currentVersionId}
          className="rounded bg-[var(--shell-muted-bg)] px-3 py-1.5 text-sm font-medium hover:bg-[var(--color-neutral-300)] disabled:opacity-50"
        >
          {loading ? "…" : t("legal.settings.publishCheck.validate")}
        </button>
        <Button variant="default" size="sm" type="button" onClick={handlePublish} disabled={!canPublish || publishLoading || !currentVersionId}>
          {publishLoading ? "…" : t("legal.settings.publish")}
        </Button>
        {currentVersionStatus === "published" && (
          <button
            type="button"
            onClick={handleArchive}
            disabled={actionLoading || !currentVersionId}
            className="rounded bg-[var(--shell-muted-bg)] px-3 py-1.5 text-sm font-medium hover:bg-[var(--color-neutral-300)] disabled:opacity-50"
          >
            {actionLoading ? "…" : t("legal.settings.archive")}
          </button>
        )}
      </div>
      {!hasChecked && currentVersionId && (
        <p className="mt-2 text-sm text-[var(--status-warn-fg)]">
          {t("legal.settings.publishDisabledNeedsValidCheck")}
        </p>
      )}
      {result && (
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">
              {result.isPublishable
                ? t("legal.settings.publishCheck.passed")
                : t("legal.settings.publishCheck.failed")}
            </span>
            {result.warnings.length > 0 && (
              <span className="text-[var(--status-warn-fg)]">
                ({result.warnings.length} {t("legal.settings.publishCheck.warnings")})
              </span>
            )}
          </div>
          {result.errors.length > 0 && (
            <div>
              <h4 className="text-sm font-medium">{t("legal.settings.publishCheck.errors")}</h4>
              <ul className="list-inside list-disc text-sm text-[var(--status-bad-fg)]">
                {result.errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          {result.warnings.length > 0 && (
            <div>
              <h4 className="text-sm font-medium">{t("legal.settings.publishCheck.warnings")}</h4>
              <ul className="list-inside list-disc text-sm text-[var(--status-warn-fg)]">
                {result.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          {result.placeholderFindings && result.placeholderFindings.length > 0 && (
            <div>
              <h4 className="text-sm font-medium">{t("legal.settings.placeholderMarkers")}</h4>
              <ul className="list-inside list-disc text-sm">
                {result.placeholderFindings.map((f, i) => (
                  <li key={i} className={f.severity === "error" ? "text-[var(--status-bad-fg)]" : "text-[var(--status-warn-fg)]"}>
                    {f.marker} {f.excerpt && `(${f.excerpt})`}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {result.checkedFields.length > 0 && (
            <div>
              <h4 className="text-sm font-medium">
                {t("legal.settings.publishCheck.checkedFields")}
              </h4>
              <p className="text-sm text-[var(--shell-text-secondary)]">
                {result.checkedFields.join(", ")}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
