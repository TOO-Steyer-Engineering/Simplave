import { getLegalDocument } from "@/lib/legal/actions";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { createOptionalClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { I18nProvider } from "@/i18n/I18nProvider";

export const metadata = {
  title: "Impressum",
  description: "Anbieterkennzeichnung",
};

export default async function ImpressumPage({
  searchParams,
}: {
  searchParams: Promise<{ locale?: string }>;
}) {
  const params = await searchParams;
  const { locale } = await getServerTranslator();
  const effectiveLocale = params.locale ?? locale;
  const supabase = await createOptionalClient();

  const [doc, publisherRes] = await Promise.all([
    getLegalDocument("imprint", effectiveLocale),
    supabase
      ? supabase
          .schema("legal")
          .from("system_publishers")
          .select("*")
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
          <ImprintPlaceholder publisher={publisherRes.data} />
        )}
      </div>
    </I18nProvider>
  );
}

function ImprintPlaceholder({
  publisher,
}: {
  publisher: {
    legal_name?: string;
    brand_name?: string;
    legal_form?: string;
    street?: string;
    postal_code?: string;
    city?: string;
    country_code?: string;
    contact_email?: string;
    contact_phone?: string;
    website_url?: string;
    managing_directors?: unknown;
    commercial_register_name?: string;
    commercial_register_number?: string;
    vat_id?: string;
  } | null;
}) {
  if (!publisher) {
    return (
      <article className="prose prose-gray dark:prose-invert max-w-none">
        <h1 className="text-2xl font-bold">Impressum</h1>
        <p>Anbieterkennzeichnung wird geladen…</p>
      </article>
    );
  }
  const directors =
    Array.isArray(publisher.managing_directors) && publisher.managing_directors.length > 0
      ? (publisher.managing_directors as string[]).join(", ")
      : null;
  return (
    <article className="prose prose-gray dark:prose-invert max-w-none">
      <h1 className="text-2xl font-bold">Impressum</h1>
      <p>
        <strong>{publisher.legal_name}</strong>
        {publisher.legal_form && ` (${publisher.legal_form})`}
      </p>
      {directors && <p>Vertreten durch: {directors}</p>}
      <p>
        {publisher.street}<br />
        {publisher.postal_code} {publisher.city}<br />
        {publisher.country_code}
      </p>
      <p>
        Kontakt:{" "}
        <a href={`mailto:${publisher.contact_email}`}>{publisher.contact_email}</a>
        {publisher.contact_phone && ` | ${publisher.contact_phone}`}
      </p>
      {publisher.commercial_register_name && publisher.commercial_register_number && (
        <p>
          {publisher.commercial_register_name}: {publisher.commercial_register_number}
        </p>
      )}
      {publisher.vat_id && <p>USt-ID: {publisher.vat_id}</p>}
      {publisher.website_url && (
        <p>
          <a href={publisher.website_url} target="_blank" rel="noopener noreferrer">
            {publisher.website_url}
          </a>
        </p>
      )}
    </article>
  );
}
