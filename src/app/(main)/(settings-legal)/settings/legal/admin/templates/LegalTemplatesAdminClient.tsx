"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";

type LegalTemplatesAdminClientProps = {
  jurisdictions: Array<{
    code: string;
    default_locale: string;
    available_locales: string[] | unknown;
  }>;
  templates: Array<{
    id: string;
    jurisdiction_code: string;
    document_kind: string;
    locale: string;
    template_name: string;
    is_default: boolean;
    is_placeholder: boolean;
    source_type: string | null;
  }>;
};

export function LegalTemplatesAdminClient({
  jurisdictions,
  templates,
}: LegalTemplatesAdminClientProps) {
  const { t } = useI18n();
  const [selectedJurisdiction, setSelectedJurisdiction] = useState(jurisdictions[0]?.code ?? "");
  const [selectedKind, setSelectedKind] = useState<string>("");

  const filtered = templates.filter((tm) => {
    if (tm.jurisdiction_code !== selectedJurisdiction) return false;
    if (selectedKind && tm.document_kind !== selectedKind) return false;
    return true;
  });

  const documentKinds = [...new Set(templates.map((t) => t.document_kind))];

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
          <label className="mb-1 block text-sm font-medium">Document kind</label>
          <NativeSelect
            value={selectedKind}
            onChange={(e) => setSelectedKind(e.target.value)}
            className="rounded-lg border border-input bg-transparent px-3 py-2"
          >
            <option value="">Alle</option>
            {documentKinds.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]">
              <th className="px-4 py-2 text-left font-medium">Document kind</th>
              <th className="px-4 py-2 text-left font-medium">Locale</th>
              <th className="px-4 py-2 text-left font-medium">Template</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.defaultTemplate")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.placeholderMarkers")}</th>
              <th className="px-4 py-2 text-left font-medium">{t("legal.settings.copyFromTemplate")}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((tm) => (
              <tr key={tm.id} className="border-b border-[var(--shell-border-subtle)]">
                <td className="px-4 py-2">{tm.document_kind}</td>
                <td className="px-4 py-2">{tm.locale}</td>
                <td className="px-4 py-2">{tm.template_name}</td>
                <td className="px-4 py-2">{tm.is_default ? "✓" : "–"}</td>
                <td className="px-4 py-2">{tm.is_placeholder ? "✓" : "–"}</td>
                <td className="px-4 py-2">
                  <span className="text-[var(--shell-text-muted)] text-xs">
                    Copy-to-draft (Action)
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtered.length === 0 && (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("legal.settings.adminUi.noTemplatesForSelection")}</p>
      )}
    </div>
  );
}
