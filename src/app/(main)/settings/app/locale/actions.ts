"use server";

import { createClient } from "@/lib/database/server";
import { revalidatePath } from "next/cache";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";

const CODE_TO_LOCALE: Record<string, string> = {
  de: "de-DE",
  en: "en-GB",
  es: "es-ES",
  it: "it-IT",
  nl: "nl-NL",
  pl: "pl-PL",
  ru: "ru-RU",
  fr: "fr-FR",
};

/**
 * Persists tenant default_locale (BCP-47, e.g. de-DE). Accepts also short codes (de → de-DE) for compatibility.
 */
export async function setLocaleAction(
  tenantId: string,
  localeTagOrShortCode: string
): Promise<{ error?: string }> {
  const effectiveLocale = await getEffectiveLocale();
  const { t } = await getServerTranslatorForLocale(effectiveLocale);
  const locale = CODE_TO_LOCALE[localeTagOrShortCode] ?? localeTagOrShortCode;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: t("api.errors.notAuthenticated") };

  // Aktiver Mandant (wie public.current_tenant_id() in der RLS), nicht die Stammfirma.
  const activeTenantId = await resolveEffectiveTenantId();
  if (!activeTenantId || activeTenantId !== tenantId) {
    return { error: t("api.errors.forbidden") };
  }

  const { error } = await supabase
    .from("tenant_settings")
    .upsert({ tenant_id: tenantId, default_locale: locale }, { onConflict: "tenant_id" });

  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  revalidatePath("/settings/app/locale");
  return {};
}
