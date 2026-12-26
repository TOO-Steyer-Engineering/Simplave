import { Suspense } from "react";
import { createClient } from "@/lib/database/server";
import { redirect } from "next/navigation";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { getServerTranslator } from "@/i18n/server";
import { readLocaleOverride } from "@/app/(main)/actions/localeOverride";
import { normalizeTenantDefaultLocaleForSelect } from "@/i18n/normalizeTenantDefaultLocale";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import { loadEffectiveRegionalSettings } from "@/lib/regional/load-effective-regional-settings";
import { LocaleForm } from "./LocaleForm";
import { RegionalFormatsForm } from "./RegionalFormatsForm";
import { ScrollToSettingsSection } from "./ScrollToSettingsSection";

export default async function SettingsLocalePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  // Aktiver Mandant (Firmenwechsel oben), damit Anzeige und Speichern denselben Datensatz treffen.
  const tenantId = await resolveEffectiveTenantId();
  let rawLocale: string | null = null;
  if (tenantId) {
    const { data: ts } = await supabase
      .from("tenant_settings")
      .select("default_locale")
      .eq("tenant_id", tenantId)
      .single();
    rawLocale = (ts as { default_locale?: string })?.default_locale ?? null;
  }
  const locale = normalizeTenantDefaultLocaleForSelect(rawLocale);

  let effectiveRegional: Awaited<ReturnType<typeof loadEffectiveRegionalSettings>> | null = null;
  if (tenantId) {
    effectiveRegional = await loadEffectiveRegionalSettings(supabase, tenantId);
  }

  const sessionOverride = await readLocaleOverride();
  const hasSessionLocaleOverride = sessionOverride != null;

  const { t } = await getServerTranslator();
  return (
    <TreePageMain>
      <Suspense fallback={null}>
        <ScrollToSettingsSection />
      </Suspense>
      <TreePageHeader title={t("nav.appLocaleAndFormats")} />
      <div id="tenant-default-language" className="scroll-mt-20 space-y-6">
        <TreePageSection title={t("settings.tenantDefaultLanguageSectionTitle")}>
          <LocaleForm
            tenantId={tenantId ?? undefined}
            initialLocale={locale}
            hasSessionLocaleOverride={hasSessionLocaleOverride}
            sessionOverrideLang={sessionOverride}
          />
        </TreePageSection>
      </div>
      <div id="regional-formats" className="scroll-mt-20 mt-6 space-y-6">
        <TreePageSection title={t("settings.regionalFormatsSectionTitle")}>
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("settings.regionalFormatsHonestIntro")}</p>
          <p className="mt-3 text-sm text-[var(--shell-text-secondary)]">{t("settings.regionalFormatsFutureHint")}</p>
          {effectiveRegional ? (
            <div className="mt-6">
              <RegionalFormatsForm
                tenantId={tenantId ?? undefined}
                initialDefaultCurrency={effectiveRegional.defaultCurrencyCode}
                initialDateStyle={effectiveRegional.dateStyle}
                initialTimeStyle={effectiveRegional.timeStyle}
                initialTimezone={effectiveRegional.timezone}
              />
            </div>
          ) : null}
        </TreePageSection>
      </div>
    </TreePageMain>
  );
}
