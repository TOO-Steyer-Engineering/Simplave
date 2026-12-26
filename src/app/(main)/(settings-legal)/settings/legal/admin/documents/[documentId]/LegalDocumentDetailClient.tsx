"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";

type LegalDocumentDetailClientProps = {
  documentId: string;
  jurisdictionCode: string;
  availableLocales: string[];
  previewContent: {
    locale: string;
    title: string;
    contentMarkdown: string;
  } | null;
  previewLocale?: string;
};

export function LegalDocumentDetailClient({
  documentId,
  jurisdictionCode,
  availableLocales,
  previewContent,
  previewLocale,
}: LegalDocumentDetailClientProps) {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleLocaleChange = (locale: string) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.set("previewLocale", locale);
    router.push(`?${params.toString()}`);
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-medium">{t("legal.settings.publishCheck.title")} / Preview</h2>
      <div>
        <label className="mb-1 block text-sm font-medium">
          {t("legal.settings.availableLocales")}
        </label>
        <NativeSelect
          value={previewLocale ?? availableLocales[0] ?? ""}
          onChange={(e) => handleLocaleChange(e.target.value)}
          className="rounded-lg border border-input bg-[var(--shell-card-bg)] px-3 py-2 text-sm"
        >
          {availableLocales.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </NativeSelect>
      </div>
      {previewContent ? (
        <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
          <p className="mb-2 text-xs text-[var(--shell-text-muted)]">
            {t("legal.settings.fallbackLocale")}: {previewContent.locale}
          </p>
          <h3 className="mb-2 font-medium">{previewContent.title}</h3>
          <div className="prose prose-sm dark:prose-invert max-w-none">
            <pre className="whitespace-pre-wrap text-sm">{previewContent.contentMarkdown}</pre>
          </div>
        </div>
      ) : (
        <p className="text-sm text-[var(--shell-text-muted)]">
          {t("legal.settings.fallbackLocale")}: Kein Inhalt für gewählte Sprache.
        </p>
      )}
    </div>
  );
}
