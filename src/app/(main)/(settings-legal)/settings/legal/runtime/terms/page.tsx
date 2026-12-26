import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { createClient } from "@/lib/database/server";
import { getEffectiveTenantLegalDocumentAction } from "@/lib/legal/actions";
import { LegalDocumentContent } from "@/components/legal/LegalDocumentContent";
import { LegalRuntimeAcceptForm } from "./LegalRuntimeAcceptForm";

export const metadata = {
  title: "Terms",
  description: "Nutzungsbedingungen",
};

export default async function LegalRuntimeTermsPage() {
  const { t, locale } = await getServerTranslator();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  const tenantId = profile?.tenant_id ?? null;

  const doc = await getEffectiveTenantLegalDocumentAction(tenantId, "terms", locale, null);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">{t("legal.terms.title")}</p>
      {doc && (
        <>
          <LegalRuntimeAcceptForm
            tenantId={tenantId}
            documentKind="terms"
            versionId={doc.version_id}
            locale={locale}
          />
          <LegalDocumentContent
            title={doc.title}
            contentMarkdown={doc.content_markdown}
            summary={doc.summary}
          />
        </>
      )}
      {!doc && <p className="text-[var(--shell-text-muted)]">{t("common.noData")}</p>}
    </div>
  );
}
