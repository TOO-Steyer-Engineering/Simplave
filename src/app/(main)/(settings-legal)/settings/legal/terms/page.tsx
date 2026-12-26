import { getLegalDocument } from "@/lib/legal/actions";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { getServerTranslator } from "@/i18n/server";

export const metadata = {
  title: "Nutzungsbedingungen",
  description: "Allgemeine Nutzungsbedingungen",
};

export default async function SettingsLegalTermsPage() {
  const { t, locale } = await getServerTranslator();
  const doc = await getLegalDocument("terms", locale);

  if (doc) {
    return (
      <div>
        <p className="mb-4 text-2xl font-bold">{t("legal.terms.title")}</p>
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
      <p className="mb-4 text-2xl font-bold">{t("legal.terms.title")}</p>
      <p className="text-[var(--shell-text-secondary)]">Nutzungsbedingungen werden geladen…</p>
    </div>
  );
}
