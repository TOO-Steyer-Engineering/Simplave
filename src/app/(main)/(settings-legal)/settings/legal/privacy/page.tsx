import { getLegalDocument } from "@/lib/legal/actions";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { getServerTranslator } from "@/i18n/server";

export const metadata = {
  title: "Datenschutz",
  description: "Datenschutzhinweise",
};

export default async function SettingsLegalPrivacyPage() {
  const { t, locale } = await getServerTranslator();
  const doc = await getLegalDocument("privacy", locale);

  if (doc) {
    return (
      <div>
        <p className="mb-4 text-2xl font-bold">{t("legal.privacy.title")}</p>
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
      <p className="mb-4 text-2xl font-bold">{t("legal.privacy.title")}</p>
      <p className="text-[var(--shell-text-secondary)]">Datenschutzhinweise werden geladen…</p>
    </div>
  );
}
