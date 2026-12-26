"use client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

import { useI18n } from "@/i18n/I18nProvider";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Routes } from "@/lib/routes";
import type { InternalQACheckResult } from "@/lib/legal/actions";
import {
  runLegalInternalQAChecksAction,
  getLegalInternalQADashboardAction,
  seedLegalQAIssuesAction,
} from "@/lib/legal/actions";

const JURISDICTIONS = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];
const DOCUMENT_KINDS = ["legal_notice", "privacy_notice", "terms", "about", "licenses", "accessibility", "security"];

type LegalQAAdminClientProps = {
  qaResults: InternalQACheckResult[];
};

export function LegalQAAdminClient({ qaResults }: LegalQAAdminClientProps) {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const jurisdictionFilter = searchParams?.get("jurisdiction") ?? "";
  const documentKindFilter = searchParams?.get("documentKind") ?? "";
  const [runningQA, setRunningQA] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const setFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`${Routes.legal.admin.qa}?${params.toString()}`);
  };

  const filtered = qaResults.filter((r) => {
    if (jurisdictionFilter && r.jurisdictionCode !== jurisdictionFilter) return false;
    if (documentKindFilter && r.documentKind !== documentKindFilter) return false;
    return true;
  });

  const handleRunQA = async () => {
    if (!jurisdictionFilter || !documentKindFilter) return;
    setRunningQA(true);
    try {
      await runLegalInternalQAChecksAction(jurisdictionFilter, documentKindFilter);
      router.refresh();
    } finally {
      setRunningQA(false);
    }
  };

  const handleSeedQAIssues = async () => {
    setSeeding(true);
    try {
      const res = await seedLegalQAIssuesAction(jurisdictionFilter || null);
      if (res.ok) router.refresh();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <div>
          <label className="mb-1 block text-sm font-medium">{t("legal.settings.jurisdiction")}</label>
          <NativeSelect
            value={jurisdictionFilter}
            onChange={(e) => setFilter("jurisdiction", e.target.value)}
            className="rounded-lg border border-input bg-transparent px-3 py-2"
          >
            <option value="">Alle</option>
            {JURISDICTIONS.map((j) => (
              <option key={j} value={j}>{j}</option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">{t("legal.settings.documentKind")}</label>
          <NativeSelect
            value={documentKindFilter}
            onChange={(e) => setFilter("documentKind", e.target.value)}
            className="rounded-lg border border-input bg-transparent px-3 py-2"
          >
            <option value="">Alle</option>
            {DOCUMENT_KINDS.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex items-end gap-2">
          <Button variant="default" size="sm" onClick={handleRunQA} disabled={runningQA || !jurisdictionFilter || !documentKindFilter}>
            {runningQA ? "..." : t("legal.settings.runQA")}
          </Button>
          <Button variant="warning" size="sm" onClick={handleSeedQAIssues} disabled={seeding}>
            {seeding ? "..." : t("legal.settings.seedQAIssues")}
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.jurisdiction")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.documentKind")}</th>
              <th className="px-4 py-2 text-left font-medium">Check</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.severity")}</th>
              <th className="px-4 py-2 text-left font-medium">Status</th>
              <th className="px-4 py-2 text-left font-medium">Message</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
                  {t("legal.settings.adminUi.noQAResults")}
                </td>
              </tr>
            ) : (
              filtered.map((r, i) => (
                <tr key={`${r.jurisdictionCode}-${r.documentKind}-${r.checkKey}-${i}`} className="border-b border-[var(--shell-border-subtle)]">
                  <td className="px-4 py-2">{r.jurisdictionCode}</td>
                  <td className="px-4 py-2">{r.documentKind}</td>
                  <td className="px-4 py-2">{r.checkKey}</td>
                  <td className="px-4 py-2">{r.severity}</td>
                  <td className="px-4 py-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs ${
                        r.status === "pass"
                          ? "ui-status ui-status--ok"
                          : r.status === "fail"
                            ? "ui-status ui-status--bad"
                            : "ui-status ui-status--warn"
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-2">{r.message}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
