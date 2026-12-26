import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.publisher.title",
    "legal.settings.adminUi.pages.publisher.description",
  );
}

export default async function LegalAdminPublisherPage() {
  const { t } = await getServerTranslator();
  const supabase = await createClient();

  const { data: publisher } = await supabase
    .schema("legal")
    .from("system_publishers")
    .select("*")
    .eq("code", "easy_erp")
    .single();

  return (
    <div className="space-y-6">
      <p className="text-2xl font-bold">{t("legal.settings.admin.publisher")}</p>
      <p className="text-[var(--shell-text-secondary)]">
        Hersteller-/Anbieterangaben für Simplave sind global und nur durch System-/Superadmin pflegbar.
        Phase 1: Nur Anzeige.
      </p>
      {publisher ? (
        <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-4">
          <dl className="grid gap-2 sm:grid-cols-2">
            <dt className="font-medium">legal_name</dt>
            <dd>{publisher.legal_name}</dd>
            <dt className="font-medium">brand_name</dt>
            <dd>{publisher.brand_name}</dd>
            <dt className="font-medium">street</dt>
            <dd>{publisher.street}</dd>
            <dt className="font-medium">postal_code, city</dt>
            <dd>{publisher.postal_code} {publisher.city}</dd>
            <dt className="font-medium">country_code</dt>
            <dd>{publisher.country_code}</dd>
            <dt className="font-medium">contact_email</dt>
            <dd>{publisher.contact_email}</dd>
            {publisher.support_email && (
              <>
                <dt className="font-medium">support_email</dt>
                <dd>{publisher.support_email}</dd>
              </>
            )}
            {publisher.security_email && (
              <>
                <dt className="font-medium">security_email</dt>
                <dd>{publisher.security_email}</dd>
              </>
            )}
          </dl>
        </div>
      ) : (
        <p className="text-[var(--shell-text-secondary)]">Kein Herstellerprofil hinterlegt.</p>
      )}
    </div>
  );
}
