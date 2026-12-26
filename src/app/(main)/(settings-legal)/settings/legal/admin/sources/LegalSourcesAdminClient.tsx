"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { useState } from "react";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useI18n } from "@/i18n/I18nProvider";
import Link from "next/link";
import { Routes } from "@/lib/routes";

type SourceRow = {
  source_id: string;
  jurisdiction_code: string;
  source_type: string;
  source_title: string;
  source_url: string | null;
  is_primary_source: boolean;
  checked_at: string | null;
  linked_sections_count: number;
  linked_glossary_count: number;
};

type LegalSourcesAdminClientProps = {
  jurisdictions: Array<{
    code: string;
    default_locale: string;
    display_name: Record<string, string> | unknown;
  }>;
  sources: SourceRow[];
};

export function LegalSourcesAdminClient({
  jurisdictions,
  sources,
}: LegalSourcesAdminClientProps) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();
  const [selectedJurisdiction, setSelectedJurisdiction] = useState(
    jurisdictions[0]?.code ?? ""
  );

  const jurSources = sources.filter(
    (s) => s.jurisdiction_code === selectedJurisdiction
  );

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
            {jurisdictions.map((j) => (
              <option key={j.code} value={j.code}>
                {j.code}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
              <th className="px-4 py-2 text-left font-medium">
                {t("legal.settings.sourceType")}
              </th>
              <th className="px-4 py-2 text-left font-medium">
                {t("legal.settings.sourceTitle")}
              </th>
              <th className="px-4 py-2 text-left font-medium">
                {t("legal.settings.sourceUrl")}
              </th>
              <th className="px-4 py-2 text-left font-medium">
                {t("legal.settings.primarySource")}
              </th>
              <th className="px-4 py-2 text-left font-medium">
                {t("legal.settings.checkedAt")}
              </th>
              <th className="px-4 py-2 text-left font-medium">
                {t("legal.settings.sections")} (linked)
              </th>
              <th className="px-4 py-2 text-left font-medium">
                {t("legal.settings.glossary")} (linked)
              </th>
            </tr>
          </thead>
          <tbody>
            {jurSources.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-[var(--shell-text-muted)]">
                  {t("legal.settings.adminUi.noSourcesForJurisdiction", { jurisdiction: selectedJurisdiction })}
                </td>
              </tr>
            ) : (
              jurSources.map((s) => (
                <tr
                  key={s.source_id}
                  className="border-b border-[var(--shell-border-subtle)]"
                >
                  <td className="px-4 py-2">{s.source_type}</td>
                  <td className="px-4 py-2 font-medium">{s.source_title}</td>
                  <td className="px-4 py-2">
                    {s.source_url ? (
                      <a
                        href={s.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ui-link"
                      >
                        {s.source_url.slice(0, 40)}…
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {s.is_primary_source ? (
                      <span className="rounded bg-[var(--status-ok-bg)] px-1.5 py-0.5 text-xs">
                        {t("common.yes")}
                      </span>
                    ) : (
                      t("common.no")
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {s.checked_at
                      ? fmt.date(s.checked_at)
                      : "—"}
                  </td>
                  <td className="px-4 py-2">{s.linked_sections_count}</td>
                  <td className="px-4 py-2">{s.linked_glossary_count}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p className="text-sm text-[var(--shell-text-muted)]">
        <Link href={Routes.legal.admin.reviewPackages} className="ui-link">
          → {t("legal.settings.reviewPackage")}
        </Link>
      </p>
    </div>
  );
}
