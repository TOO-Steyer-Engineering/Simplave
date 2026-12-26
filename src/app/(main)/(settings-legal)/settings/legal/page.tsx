import { getLegalDocument } from "@/lib/legal/actions";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { ThirdPartyNoticesTable } from "@/components/legal/ThirdPartyNoticesTable";
import { LegalSettingsAnchorNav } from "@/components/legal/LegalSettingsAnchorNav";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { LEGAL_SETTINGS_ANCHORS } from "@/lib/legal/legal-settings-anchors";
import { BRAND_NAME } from "@/lib/brand";

export const metadata = {
  title: "Rechtliches",
  description: "Rechts- und Herstellerinformationen",
};

function isLegalSchemaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("Invalid schema") && msg.toLowerCase().includes("legal");
}

type LegalDoc = Awaited<ReturnType<typeof getLegalDocument>>;
type ThirdPartyNotices = React.ComponentProps<typeof ThirdPartyNoticesTable>["notices"];

const DOC_SECTIONS = LEGAL_SETTINGS_ANCHORS.filter((s) => s.id !== "licenses");

export default async function LegalOverviewPage() {
  const { t, locale } = await getServerTranslator();
  const supabase = await createClient();

  const docs: Record<string, LegalDoc> = {};
  let notices: ThirdPartyNotices = [];
  let publisher:
    | {
        brand_name?: string;
        legal_name?: string;
        support_email?: string;
        contact_email?: string;
        security_email?: string;
      }
    | null = null;

  const docTypes = DOC_SECTIONS.map((s) => s.id);

  try {
    const [docResults, noticesRes, publisherRes] = await Promise.all([
      Promise.all(docTypes.map((type) => getLegalDocument(type, locale))),
      supabase
        .schema("legal")
        .from("third_party_notices")
        .select(
          "package_name, package_version, license_name, copyright_notice, source_url, notice_text, source_type",
        )
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase.schema("legal").from("system_publishers").select("*").eq("code", "easy_erp").single(),
    ]);
    docTypes.forEach((type, i) => {
      docs[type] = docResults[i];
    });
    notices = noticesRes.data ?? [];
    publisher = publisherRes.data;
  } catch (err) {
    if (!isLegalSchemaError(err)) throw err;
  }

  const brand = publisher?.brand_name ?? BRAND_NAME;
  const supportEmail = publisher?.support_email ?? publisher?.contact_email ?? null;

  return (
    <TreePageMain>
      <LegalSettingsAnchorNav />
      <TreePageHeader title={t("legal.settings.title")} />

      <TreePageSection className="space-y-10">
        <p className="text-[var(--shell-text-secondary)]">
          Alle rechtlichen Hinweise und Herstellerinformationen zu {brand} auf einer Seite.
        </p>

        {LEGAL_SETTINGS_ANCHORS.map((s) => {
          const doc = s.id === "licenses" ? null : docs[s.id];
          const labelKey = s.labelKey;
          return (
            <section key={s.id} id={s.id} className="scroll-mt-16 space-y-4">
              <h2 className="border-b border-[var(--shell-border-subtle)] pb-2 text-xl font-semibold">
                {t(labelKey)}
              </h2>

              {s.id === "licenses" ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    {t("legal.footerDialog.fallback.licenses")}
                  </p>
                  <ThirdPartyNoticesTable notices={notices} emptyLabel={t("legal.licenses.fallbackBody")} />
                </>
              ) : doc ? (
                <LegalDocumentContent
                  title={doc.title}
                  contentMarkdown={doc.content_markdown}
                  summary={doc.summary}
                  showTitle={false}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t(`legal.footerDialog.fallback.${s.id}`, { brand })}
                </p>
              )}

              {s.id === "security" && (supportEmail || publisher?.security_email) ? (
                <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-4 text-sm">
                  {supportEmail ? (
                    <p>
                      Support:{" "}
                      <a href={`mailto:${supportEmail}`} className="ui-link">
                        {supportEmail}
                      </a>
                    </p>
                  ) : null}
                  {publisher?.security_email ? (
                    <p>
                      Sicherheit:{" "}
                      <a href={`mailto:${publisher.security_email}`} className="ui-link">
                        {publisher.security_email}
                      </a>
                    </p>
                  ) : null}
                </div>
              ) : null}
            </section>
          );
        })}
      </TreePageSection>
    </TreePageMain>
  );
}
