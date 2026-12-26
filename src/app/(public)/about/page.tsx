import { getLegalDocument } from "@/lib/legal/actions";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { createOptionalClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { I18nProvider } from "@/i18n/I18nProvider";
import { BRAND_NAME } from "@/lib/brand";

export const metadata = {
  title: `Über ${BRAND_NAME}`,
  description: "Produkt- und Herstellerinformationen",
};

export default async function AboutPage({
  searchParams,
}: {
  searchParams: Promise<{ locale?: string }>;
}) {
  const params = await searchParams;
  const { locale } = await getServerTranslator();
  const effectiveLocale = params.locale ?? locale;
  const supabase = await createOptionalClient();

  const [doc, publisherRes] = await Promise.all([
    getLegalDocument("about", effectiveLocale),
    supabase
      ? supabase
          .schema("legal")
          .from("system_publishers")
          .select("*")
          .eq("code", "easy_erp")
          .single()
      : Promise.resolve({ data: null }),
  ]);

  const publisher = publisherRes.data;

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
          <AboutPlaceholder publisher={publisher} />
        )}
      </div>
    </I18nProvider>
  );
}

function AboutPlaceholder({
  publisher,
}: {
  publisher: {
    legal_name?: string;
    brand_name?: string;
    contact_email?: string;
    support_email?: string;
    security_email?: string;
  } | null;
}) {
  const manufacturer = publisher?.legal_name ?? "Simplave contributors";
  return (
    <article className="prose prose-gray dark:prose-invert max-w-none">
      <h1 className="text-2xl font-bold">Über {BRAND_NAME}</h1>
      <p>
        {BRAND_NAME} ist ein Produkt von {manufacturer}. Der Leitstand für den
        Arbeitsalltag — Mail, Office, Projekte, Finanzen und Personal in einem System.
      </p>
      <p>© {new Date().getFullYear()} {manufacturer}. Alle Rechte vorbehalten.</p>
      {(publisher?.support_email || publisher?.contact_email) && (
        <p>
          Support:{" "}
          <a href={`mailto:${publisher.support_email ?? publisher.contact_email}`}>
            {publisher.support_email ?? publisher.contact_email}
          </a>
        </p>
      )}
      {publisher?.security_email && (
        <p>
          Sicherheitskontakt:{" "}
          <a href={`mailto:${publisher.security_email}`}>{publisher.security_email}</a>
        </p>
      )}
    </article>
  );
}
