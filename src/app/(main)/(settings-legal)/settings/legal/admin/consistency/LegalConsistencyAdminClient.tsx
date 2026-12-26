"use client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

import { useI18n } from "@/i18n/I18nProvider";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Routes } from "@/lib/routes";
import type { ConsistencyFindingItem } from "@/lib/legal/actions";
import { runLegalConsistencyChecksAction } from "@/lib/legal/actions";

const JURISDICTIONS = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];

type LegalConsistencyAdminClientProps = {
  findings: ConsistencyFindingItem[];
  jurisdictionFilter: string | null;
};

export function LegalConsistencyAdminClient({
  findings,
  jurisdictionFilter,
}: LegalConsistencyAdminClientProps) {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [running, setRunning] = useState(false);

  const setFilter = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`${Routes.legal.admin.consistency}?${params.toString()}`);
  };

  const handleRunConsistencyChecks = async () => {
    const jurisdictions = jurisdictionFilter ? [jurisdictionFilter] : JURISDICTIONS;
    setRunning(true);
    try {
      for (const jur of jurisdictions) {
        await runLegalConsistencyChecksAction(jur);
      }
      router.refresh();
    } finally {
      setRunning(false);
    }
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
        <div className="flex items-end">
          <Button variant="default" size="sm" onClick={handleRunConsistencyChecks} disabled={running}>
            {running ? "..." : t("legal.settings.runConsistencyChecks")}
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.jurisdiction")}</th>
              <th className="px-4 py-2 text-left font-medium">Finding Key</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.severity")}</th>
              <th className="px-4 py-2 text-left font-medium">Status</th>
              <th className="px-4 py-2 text-left font-medium">Message</th>
              <th className="px-4 py-2 text-left font-medium">Related Docs</th>
            </tr>
          </thead>
          <tbody>
            {findings.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
                  {t("legal.settings.adminUi.noConsistencyFindings")}
                </td>
              </tr>
            ) : (
              findings.map((f) => (
                <tr key={f.id} className="border-b border-[var(--shell-border-subtle)]">
                  <td className="px-4 py-2">{f.jurisdictionCode}</td>
                  <td className="px-4 py-2">{f.findingKey}</td>
                  <td className="px-4 py-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs ${
                        f.severity === "fail"
                          ? "ui-status ui-status--bad"
                          : "ui-status ui-status--warn"
                      }`}
                    >
                      {f.severity}
                    </span>
                  </td>
                  <td className="px-4 py-2">{f.status}</td>
                  <td className="px-4 py-2">{f.message}</td>
                  <td className="px-4 py-2">{(f.relatedDocumentKinds ?? []).join(", ") || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
