"use client";

import { useI18n } from "@/i18n/I18nProvider";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { buttonClasses } from "@/components/ui/button-classes";
import type { LegalSectionItem } from "@/lib/legal/actions";

type LegalDocumentSectionsPanelProps = {
  documentId: string;
  jurisdictionCode: string;
  documentKind: string;
  versionId: string | null;
  locale: string;
  sections: LegalSectionItem[];
  availableLocales: string[];
};

export function LegalDocumentSectionsPanel({
  documentId,
  jurisdictionCode,
  documentKind,
  versionId,
  locale,
  sections,
  availableLocales,
}: LegalDocumentSectionsPanelProps) {
  const { t } = useI18n();

  if (!versionId) {
    return (
      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-4">
        <h2 className="mb-2 text-lg font-medium">{t("legal.settings.sections")}</h2>
        <p className="text-sm text-[var(--shell-text-muted)]">
          Keine Version zum Bearbeiten. Bitte zuerst eine Version anlegen.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <h2 className="mb-2 text-lg font-medium">{t("legal.settings.sectionCompleteness")}</h2>
      <p className="mb-3 text-xs text-[var(--shell-text-muted)]">
        Locale: {locale} | {t("legal.settings.sections")}: {sections.length}
      </p>

      <div className="mb-4 flex flex-wrap gap-2">
        <Link href={Routes.legal.admin.sources} className={buttonClasses({ variant: "secondary" })}>
          {t("legal.settings.sourceTraceability")}
        </Link>
        <Link
          href={`${Routes.legal.admin.reviewPackages}?jurisdiction=${jurisdictionCode}`}
          className={buttonClasses({ variant: "secondary" })}
        >
          {t("legal.settings.reviewPackage")}
        </Link>
      </div>

      {sections.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-muted)]">
          Keine Abschnitte für diese Version/Locale. Abschnitte können über {t("legal.settings.editSection")} angelegt werden.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--shell-border-subtle)]">
                <th className="px-2 py-1 text-left font-medium">{t("legal.settings.sectionLabel")}</th>
                <th className="px-2 py-1 text-left font-medium">{t("legal.settings.sectionStatus")}</th>
                <th className="px-2 py-1 text-left font-medium">{t("legal.settings.productionStatus")}</th>
                <th className="px-2 py-1 text-left font-medium">{t("legal.settings.qaStatus")}</th>
                <th className="px-2 py-1 text-left font-medium">{t("legal.settings.sectionSourceState")}</th>
                <th className="px-2 py-1 text-left font-medium">Placeholder</th>
                <th className="px-2 py-1 text-left font-medium">{t("legal.settings.qaNote")}</th>
              </tr>
            </thead>
            <tbody>
              {sections.map((s) => (
                <tr key={s.sectionKey} className="border-b border-[var(--shell-border-subtle)]">
                  <td className="px-2 py-1">
                    <span className="font-medium">{s.sectionLabel}</span>
                    {s.isRequired && (
                      <span className="ml-1 text-[var(--status-warn-fg)]">*</span>
                    )}
                  </td>
                  <td className="px-2 py-1">
                    <span className="rounded bg-[var(--shell-muted-bg)] px-1 py-0.5 text-xs">
                      {s.status}
                    </span>
                  </td>
                  <td className="px-2 py-1">
                    {s.productionStatus ? (
                      <span className="rounded bg-[var(--shell-muted-bg)] px-1 py-0.5 text-xs">
                        {s.productionStatus}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-2 py-1">
                    {s.qaStatus ? (
                      <span className="rounded bg-[var(--shell-muted-bg)] px-1 py-0.5 text-xs">
                        {s.qaStatus}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-2 py-1">
                    {s.hasSources ? (
                      <span className="text-[var(--status-ok-fg)]">✓</span>
                    ) : s.missingSource ? (
                      <span className="text-[var(--status-warn-fg)]">
                        {t("legal.settings.missingSources")}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-2 py-1">
                    {s.hasPlaceholderRisk ? (
                      <span className="text-[var(--status-warn-fg)]">⚠</span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-2 py-1 max-w-[120px] truncate" title={s.qaNote ?? undefined}>
                    {s.qaNote ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
