import { getLegalDocument } from "@/lib/legal/actions";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { getServerTranslator } from "@/i18n/server";
import { I18nProvider } from "@/i18n/I18nProvider";

export const metadata = {
  title: "Barrierefreiheit",
  description: "Barrierefreiheitserklärung",
};

export default async function AccessibilityPage({
  searchParams,
}: {
  searchParams: Promise<{ locale?: string }>;
}) {
  const params = await searchParams;
  const { locale } = await getServerTranslator();
  const effectiveLocale = params.locale ?? locale;

  const doc = await getLegalDocument("accessibility", effectiveLocale);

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
            <h1 className="text-2xl font-bold">Barrierefreiheit</h1>
            <p>Barrierefreiheitserklärung wird geladen…</p>
          </article>
        )}
      </div>
    </I18nProvider>
  );
}
