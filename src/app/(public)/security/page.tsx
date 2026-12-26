import { getLegalDocument } from "@/lib/legal/actions";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { createOptionalClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { I18nProvider } from "@/i18n/I18nProvider";

export const metadata = {
  title: "Sicherheit",
  description: "Security und Disclosure",
};

export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ locale?: string }>;
}) {
  const params = await searchParams;
  const { locale } = await getServerTranslator();
  const effectiveLocale = params.locale ?? locale;
  const supabase = await createOptionalClient();

  const [doc, publisherRes] = await Promise.all([
    getLegalDocument("security", effectiveLocale),
    supabase
      ? supabase
          .schema("legal")
          .from("system_publishers")
          .select("security_email, contact_email")
          .eq("code", "easy_erp")
          .single()
      : Promise.resolve({ data: null }),
  ]);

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
            <h1 className="text-2xl font-bold">Sicherheit</h1>
            <p>Security-Kontakt und Meldeweg für Sicherheitslücken.</p>
            {(publisherRes.data?.security_email || publisherRes.data?.contact_email) && (
              <p>
                Bitte melden Sie Sicherheitslücken an:{" "}
                <a href={`mailto:${publisherRes.data.security_email ?? publisherRes.data.contact_email}`}>
                  {publisherRes.data.security_email ?? publisherRes.data.contact_email}
                </a>
              </p>
            )}
          </article>
        )}
      </div>
    </I18nProvider>
  );
}
