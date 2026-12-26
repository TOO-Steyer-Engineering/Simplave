import { getLegalDocument } from "@/lib/legal/actions";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { BRAND_NAME } from "@/lib/brand";

export const metadata = {
  title: `Über ${BRAND_NAME}`,
  description: "Produkt- und Herstellerinformationen",
};

function isLegalSchemaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("Invalid schema") && msg.toLowerCase().includes("legal");
}

export default async function SettingsLegalAboutPage() {
  const { t, locale } = await getServerTranslator();
  const supabase = await createClient();

  let doc: Awaited<ReturnType<typeof getLegalDocument>> = null;
  let publisher: { brand_name?: string; legal_name?: string; support_email?: string; contact_email?: string; security_email?: string } | null = null;

  try {
    const [docRes, publisherRes] = await Promise.all([
      getLegalDocument("about", locale),
      supabase.schema("legal").from("system_publishers").select("*").eq("code", "easy_erp").single(),
    ]);
    doc = docRes;
    publisher = publisherRes.data;
  } catch (err) {
    if (!isLegalSchemaError(err)) throw err;
  }

  const manufacturer = publisher?.legal_name ?? "Simplave contributors";

  return (
    <div className="space-y-6">
      <p className="text-2xl font-bold">{t("legal.about.title")}</p>
      {doc ? (
        <LegalDocumentContent
          title={doc.title}
          contentMarkdown={doc.content_markdown}
          summary={doc.summary}
        />
      ) : (
        <p>{BRAND_NAME} ist ein Produkt von {manufacturer}.</p>
      )}
      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-4">
        <h2 className="mb-2 font-semibold">{t("legal.settings.version")}</h2>
        <p className="text-sm text-[var(--shell-text-secondary)]">
          {BRAND_NAME} Web v0.1.0
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">Support & Sicherheit</h2>
        {(publisher?.support_email || publisher?.contact_email) && (
          <p>
            Support:{" "}
            <a href={`mailto:${publisher.support_email ?? publisher.contact_email}`} className="ui-link">
              {publisher.support_email ?? publisher.contact_email}
            </a>
          </p>
        )}
        {publisher?.security_email && (
          <p>
            Sicherheit:{" "}
            <a href={`mailto:${publisher.security_email}`} className="ui-link">
              {publisher.security_email}
            </a>
          </p>
        )}
      </section>
      <p>
        <Link href={Routes.legal.licenses} className="ui-link">
          {t("legal.licenses.title")}
        </Link>
      </p>
    </div>
  );
}
