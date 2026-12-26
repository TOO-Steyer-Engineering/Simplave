"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { useI18n } from "@/i18n/I18nProvider";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Routes } from "@/lib/routes";
import type { LegalOpenIssueItem } from "@/lib/legal/actions";

const PRIORITY_KEYS: Record<string, string> = {
  low: "legal.settings.priorityLow",
  medium: "legal.settings.priorityMedium",
  high: "legal.settings.priorityHigh",
  critical: "legal.settings.priorityCritical",
};

const STATUS_KEYS: Record<string, string> = {
  open: "legal.settings.issueStatusOpen",
  in_progress: "legal.settings.issueStatusInProgress",
  blocked: "legal.settings.issueStatusBlocked",
  resolved: "legal.settings.issueStatusResolved",
  wont_fix: "legal.settings.issueStatusWontFix",
};

const JURISDICTIONS = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];

type LegalIssuesAdminClientProps = {
  issues: LegalOpenIssueItem[];
  jurisdictionFilter: string | null;
  statusFilter: string | null;
  priorityFilter: string | null;
};

export function LegalIssuesAdminClient({
  issues,
  jurisdictionFilter,
  statusFilter,
  priorityFilter,
}: LegalIssuesAdminClientProps) {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();

  const setFilter = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`${Routes.legal.admin.issues}?${params.toString()}`);
  };

  return (
    <div className="space-y-4">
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
          <label className="mb-1 block text-sm font-medium">{t("legal.settings.priority")}</label>
          <NativeSelect
            value={priorityFilter ?? ""}
            onChange={(e) => setFilter("priority", e.target.value || null)}
            className="rounded-lg border border-input bg-transparent px-3 py-2"
          >
            <option value="">Alle</option>
            <option value="low">{t("legal.settings.priorityLow")}</option>
            <option value="medium">{t("legal.settings.priorityMedium")}</option>
            <option value="high">{t("legal.settings.priorityHigh")}</option>
            <option value="critical">{t("legal.settings.priorityCritical")}</option>
          </NativeSelect>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">{t("legal.settings.issueStatus")}</label>
          <NativeSelect
            value={statusFilter ?? ""}
            onChange={(e) => setFilter("status", e.target.value || null)}
            className="rounded-lg border border-input bg-transparent px-3 py-2"
          >
            <option value="">Alle</option>
            <option value="open">{t("legal.settings.issueStatusOpen")}</option>
            <option value="in_progress">{t("legal.settings.issueStatusInProgress")}</option>
            <option value="blocked">{t("legal.settings.issueStatusBlocked")}</option>
            <option value="resolved">{t("legal.settings.issueStatusResolved")}</option>
            <option value="wont_fix">{t("legal.settings.issueStatusWontFix")}</option>
          </NativeSelect>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.jurisdiction")}</th>
              <th className="px-4 py-2 text-left font-medium">Document</th>
              <th className="px-4 py-2 text-left font-medium">Title</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.issueCategory")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.priority")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.issueStatus")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.blockingForReview")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.sourceGap")}</th>
            </tr>
          </thead>
          <tbody>
            {issues.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
                  {t("legal.settings.adminUi.noIssues")}
                </td>
              </tr>
            ) : (
              issues.map((i) => (
                <tr key={i.id} className="border-b border-[var(--shell-border-subtle)]">
                  <td className="px-4 py-2">{i.jurisdictionCode}</td>
                  <td className="px-4 py-2">{i.documentKind ?? "—"}</td>
                  <td className="px-4 py-2 font-medium">{i.title}</td>
                  <td className="px-4 py-2">{i.issueCategory}</td>
                  <td className="px-4 py-2">{t(PRIORITY_KEYS[i.priority] ?? i.priority)}</td>
                  <td className="px-4 py-2">{t(STATUS_KEYS[i.status] ?? i.status)}</td>
                  <td className="px-4 py-2">
                    {i.blockingForReview ? (
                      <span className="rounded bg-[var(--status-bad-bg)] px-1.5 py-0.5 text-xs">✓</span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {i.sourceGap ? (
                      <span className="rounded bg-[var(--status-warn-bg)] px-1.5 py-0.5 text-xs">✓</span>
                    ) : (
                      "—"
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
