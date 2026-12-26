import { getLegalDocument } from "@/lib/legal/actions";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { getServerTranslator } from "@/i18n/server";
import { I18nProvider } from "@/i18n/I18nProvider";

export const metadata = {
  title: "Datenschutz",
  description: "Datenschutzhinweise",
};

export default async function PrivacyPage({
  searchParams,
}: {
  searchParams: Promise<{ locale?: string }>;
}) {
  const params = await searchParams;
  const { locale } = await getServerTranslator();
  const effectiveLocale = params.locale ?? locale;

  const doc = await getLegalDocument("privacy", effectiveLocale);

  return (
    <I18nProvider locale={locale}>
      <div className="mx-auto max-w-3xl">
        {doc ? (
          <LegalDocumentContent
            title={doc.title}
            contentMarkdown={doc.content_markdown}
            summary={doc.summary}
          />
        ) : (
          <article className="prose prose-gray dark:prose-invert max-w-none">
            <h1 className="text-2xl font-bold">Datenschutz</h1>
            <p>Datenschutzhinweise werden geladen…</p>
          </article>
        )}
      </div>
    </I18nProvider>
  );
}
