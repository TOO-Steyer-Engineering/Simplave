import { getLegalDocument } from "@/lib/legal/actions";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { getServerTranslator } from "@/i18n/server";

export const metadata = {
  title: "Barrierefreiheit",
  description: "Barrierefreiheitserklärung",
};

export default async function SettingsLegalAccessibilityPage() {
  const { t, locale } = await getServerTranslator();
  const doc = await getLegalDocument("accessibility", locale);

  if (doc) {
    return (
      <div>
        <p className="mb-4 text-2xl font-bold">{t("legal.accessibility.title")}</p>
        <LegalDocumentContent
          title={doc.title}
          contentMarkdown={doc.content_markdown}
          summary={doc.summary}
        />
      </div>
    );
  }
  return (
    <div>
      <p className="mb-4 text-2xl font-bold">{t("legal.accessibility.title")}</p>
      <p className="text-[var(--shell-text-secondary)]">Barrierefreiheitserklärung wird geladen…</p>
    </div>
  );
}
