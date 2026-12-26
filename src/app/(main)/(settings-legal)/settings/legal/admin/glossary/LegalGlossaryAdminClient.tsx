"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import type { TerminologyReviewItem } from "@/lib/legal/actions";

type LegalGlossaryAdminClientProps = {
  jurisdictions: Array<{
    code: string;
    default_locale: string;
    available_locales: string[] | unknown;
    display_name: Record<string, string> | unknown;
  }>;
  groups: Array<{ jurisdiction_code: string; group_key: string; sort_order: number }>;
  entries: Array<{
    id: string;
    jurisdiction_code: string;
    locale: string;
    glossary_key: string;
    label: string;
    description: string | null;
    group_key: string | null;
    is_required: boolean;
    status: string;
    source_note: string | null;
  }>;
  terminologyByJurisdiction: Record<string, TerminologyReviewItem[]>;
};

export function LegalGlossaryAdminClient({
  jurisdictions,
  groups,
  entries,
  terminologyByJurisdiction,
}: LegalGlossaryAdminClientProps) {
  const { t } = useI18n();
  const [selectedJurisdiction, setSelectedJurisdiction] = useState(jurisdictions[0]?.code ?? "");
  const [selectedGroup, setSelectedGroup] = useState<string>("");

  const jurGroups = groups.filter((g) => g.jurisdiction_code === selectedJurisdiction);
  const jurEntries = entries.filter((e) => e.jurisdiction_code === selectedJurisdiction);
  const terminologyItems = terminologyByJurisdiction[selectedJurisdiction] ?? [];
  const filteredEntries = selectedGroup
    ? jurEntries.filter((e) => e.group_key === selectedGroup)
    : jurEntries;

  const jur = jurisdictions.find((j) => j.code === selectedJurisdiction);
  const locales = Array.isArray(jur?.available_locales)
    ? jur?.available_locales
    : typeof jur?.available_locales === "string"
      ? JSON.parse(jur.available_locales as string)
      : ["de", "en"];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <div>
          <label className="mb-1 block text-sm font-medium">{t("legal.settings.jurisdiction")}</label>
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
        <div>
          <label className="mb-1 block text-sm font-medium">Group</label>
          <NativeSelect
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
            className="rounded-lg border border-input bg-transparent px-3 py-2"
          >
            <option value="">Alle</option>
            {jurGroups.map((g) => (
              <option key={g.group_key} value={g.group_key}>
                {g.group_key}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
              <th className="px-4 py-2 text-left font-medium">Locale</th>
              <th className="px-4 py-2 text-left font-medium">Key</th>
              <th className="px-4 py-2 text-left font-medium">Label</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.requiredSections")}</th>
              <th className="px-4 py-2 text-left font-medium">Status</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.sourceType")}</th>
            </tr>
          </thead>
          <tbody>
            {filteredEntries.map((e) => (
              <tr
                key={e.id}
                className={`border-b border-[var(--shell-border-subtle)] ${
                  e.is_required && e.status !== "published" ? "bg-[var(--status-warn-bg)]" : ""
                }`}
              >
                <td className="px-4 py-2">{e.locale}</td>
                <td className="px-4 py-2">{e.glossary_key}</td>
                <td className="px-4 py-2">{e.label}</td>
                <td className="px-4 py-2">{e.is_required ? "✓" : "–"}</td>
                <td className="px-4 py-2">{e.status}</td>
                <td className="px-4 py-2 text-xs text-[var(--shell-text-muted)]">{e.source_note ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filteredEntries.length === 0 && (
        <p className="text-sm text-[var(--shell-text-muted)]">
          {selectedGroup ? t("legal.settings.glossaryMissingEntries") : t("legal.settings.adminUi.noGlossaryEntriesForJurisdiction")}
        </p>
      )}

      <div className="mt-6">
        <h2 className="mb-2 text-lg font-medium">{t("legal.settings.terminologyReview")}</h2>
        <p className="mb-3 text-sm text-[var(--shell-text-muted)]">
          {t("legal.settings.preferredLabel")}, {t("legal.settings.alternateLabels")},{" "}
          {t("legal.settings.sourceConfidence")}
        </p>
        {terminologyItems.length === 0 ? (
          <p className="text-sm text-[var(--shell-text-muted)]">
            {t("legal.settings.adminUi.noTerminologyReviewEntries", { jurisdiction: selectedJurisdiction })}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
                  <th className="px-4 py-2 text-left font-medium">term_key</th>
                  <th className="px-4 py-2 text-left font-medium">{t("legal.settings.preferredLabel")}</th>
                  <th className="px-4 py-2 text-left font-medium">{t("legal.settings.alternateLabels")}</th>
                  <th className="px-4 py-2 text-left font-medium">Status</th>
                  <th className="px-4 py-2 text-left font-medium">{t("legal.settings.sourceConfidence")}</th>
                </tr>
              </thead>
              <tbody>
                {terminologyItems.map((item) => (
                  <tr key={item.termKey} className="border-b border-[var(--shell-border-subtle)]">
                    <td className="px-4 py-2">{item.termKey}</td>
                    <td className="px-4 py-2 font-medium">{item.preferredLabel}</td>
                    <td className="px-4 py-2">
                      {item.alternateLabels?.length
                        ? item.alternateLabels.join(", ")
                        : "—"}
                    </td>
                    <td className="px-4 py-2">{item.status}</td>
                    <td className="px-4 py-2">{item.sourceConfidence ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
