"use client";

import { useI18n } from "@/i18n/I18nProvider";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import type {
  DraftingProgressItem,
  SourceCoverageItem,
  LegalOpenIssueItem,
} from "@/lib/legal/actions";

const DRAFTING_STATUS_KEYS: Record<string, string> = {
  not_started: "legal.settings.draftingStatusNotStarted",
  in_progress: "legal.settings.draftingStatusInProgress",
  content_complete: "legal.settings.draftingStatusContentComplete",
  internally_reviewed: "legal.settings.draftingStatusInternallyReviewed",
  ready_for_legal_review: "legal.settings.draftingStatusReadyForLegalReview",
};

type LegalDraftingAdminClientProps = {
  progress: DraftingProgressItem[];
  coverage: SourceCoverageItem[];
  openIssues: LegalOpenIssueItem[];
};

function issueCountFor(issues: LegalOpenIssueItem[], jur: string, docKind: string): number {
  return issues.filter(
    (i) =>
      i.jurisdictionCode === jur &&
      (i.documentKind === docKind || !i.documentKind)
  ).length;
}

function coverageFor(coverage: SourceCoverageItem[], jur: string, docKind: string): number {
  const c = coverage.find((x) => x.jurisdictionCode === jur && x.documentKind === docKind);
  return c?.coveragePercent ?? 0;
}

export function LegalDraftingAdminClient({
  progress,
  coverage,
  openIssues,
}: LegalDraftingAdminClientProps) {
  const { t } = useI18n();

  return (
    <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
            <th className="px-4 py-2 text-left font-medium">{t("legal.settings.jurisdiction")}</th>
            <th className="px-4 py-2 text-left font-medium">Document</th>
            <th className="px-4 py-2 text-left font-medium">{t("legal.settings.draftingStatus")}</th>
            <th className="px-4 py-2 text-left font-medium">{t("legal.settings.progressPercent")}</th>
            <th className="px-4 py-2 text-left font-medium">{t("legal.settings.coveragePercent")}</th>
            <th className="px-4 py-2 text-left font-medium">{t("legal.settings.openIssues")}</th>
            <th className="px-4 py-2 text-left font-medium">{t("common.actions")}</th>
          </tr>
        </thead>
        <tbody>
          {progress.map((p) => (
            <tr key={`${p.jurisdictionCode}:${p.documentKind}`} className="border-b border-[var(--shell-border-subtle)]">
              <td className="px-4 py-2">{p.jurisdictionCode}</td>
              <td className="px-4 py-2">{p.documentKind}</td>
              <td className="px-4 py-2">
                <span className="rounded bg-[var(--shell-muted-bg)] px-1.5 py-0.5 text-xs">
                  {t(DRAFTING_STATUS_KEYS[p.draftingStatus] ?? p.draftingStatus)}
                </span>
              </td>
              <td className="px-4 py-2">{p.progressPercent}%</td>
              <td className="px-4 py-2">{coverageFor(coverage, p.jurisdictionCode, p.documentKind)}%</td>
              <td className="px-4 py-2">{issueCountFor(openIssues, p.jurisdictionCode, p.documentKind)}</td>
              <td className="px-4 py-2">
                <Link
                  href={Routes.legal.admin.reviewPackages}
                  className="ui-link"
                >
                  {t("legal.settings.reviewPackage")}
                </Link>
                {" · "}
                <Link
                  href={`${Routes.legal.admin.issues}?jurisdiction=${p.jurisdictionCode}`}
                  className="ui-link"
                >
                  {t("legal.settings.openIssues")}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
