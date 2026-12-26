import { getLegalDocument } from "@/lib/legal/actions";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";

export const metadata = {
  title: "Sicherheit",
  description: "Security und Disclosure",
};

export default async function SettingsLegalSecurityPage() {
  const { t, locale } = await getServerTranslator();
  const supabase = await createClient();

  const [doc, publisherRes] = await Promise.all([
    getLegalDocument("security", locale),
    supabase.schema("legal").from("system_publishers").select("security_email, contact_email").eq("code", "easy_erp").single(),
  ]);

  if (doc) {
    return (
      <div>
        <p className="mb-4 text-2xl font-bold">{t("legal.security.title")}</p>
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
      <p className="mb-4 text-2xl font-bold">{t("legal.security.title")}</p>
      <p>Security-Kontakt und Meldeweg für Sicherheitslücken.</p>
      {(publisherRes.data?.security_email || publisherRes.data?.contact_email) && (
        <p className="mt-2">
          Bitte melden Sie Sicherheitslücken an:{" "}
          <a href={`mailto:${publisherRes.data.security_email ?? publisherRes.data.contact_email}`} className="ui-link">
            {publisherRes.data.security_email ?? publisherRes.data.contact_email}
          </a>
        </p>
      )}
    </div>
  );
}
