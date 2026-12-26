"use server";

import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { revalidatePath } from "next/cache";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
import type { RegionalDateStyle, RegionalTimeStyle } from "@/lib/regional/types";
import { buildRegionalCurrencyWrites } from "@/lib/regional/persist-regional-defaults";
import { isValidTimezone } from "@/lib/regional/types";

const CURRENCY_RE = /^[A-Z]{3}$/;

export async function saveRegionalFormatsAction(input: {
  tenantId: string;
  default_currency: string;
  regional_date_style: RegionalDateStyle;
  regional_time_style: RegionalTimeStyle;
  timezone: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const effectiveLocale = await getEffectiveLocale();
  const { t } = await getServerTranslatorForLocale(effectiveLocale);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: t("api.errors.notAuthenticated") };

  // Aktiver Mandant (wie public.current_tenant_id() in der RLS), nicht die Stammfirma.
  const activeTenantId = await resolveEffectiveTenantId();
  if (!activeTenantId || activeTenantId !== input.tenantId) {
    return { ok: false, error: t("api.errors.forbidden") };
  }

  const cur = input.default_currency.trim().toUpperCase();
  if (!CURRENCY_RE.test(cur)) {
    return { ok: false, error: t("settings.regionalFormatsForm.invalidCurrency") };
  }
  if (!["short", "medium", "long"].includes(input.regional_date_style)) {
    return { ok: false, error: t("settings.regionalFormatsForm.invalidDateStyle") };
  }
  if (!["short", "medium"].includes(input.regional_time_style)) {
    return { ok: false, error: t("settings.regionalFormatsForm.invalidTimeStyle") };
  }
  const tz = input.timezone.trim();
  if (!isValidTimezone(tz)) {
    return { ok: false, error: t("settings.regionalFormatsForm.invalidTimezone") };
  }

  let currencyExists = false;
  const { data: curRow, error: curErr } = await supabase
    .schema("core")
    .from("currencies")
    .select("code")
    .eq("code", cur)
    .maybeSingle();
  if (curRow?.code) {
    currencyExists = true;
  } else if (curErr && /Invalid schema/i.test(curErr.message)) {
    const service = await createServiceRoleClient();
    const { data: serviceCurRow } = await service
      .schema("core")
      .from("currencies")
      .select("code")
      .eq("code", cur)
      .maybeSingle();
    currencyExists = Boolean(serviceCurRow?.code);
  }
  if (!currencyExists) {
    return { ok: false, error: t("settings.regionalFormatsForm.currencyNotInCatalog") };
  }

  const currencyWrites = buildRegionalCurrencyWrites(cur);
  const { error } = await supabase
    .from("tenant_settings")
    .update({
      default_currency: currencyWrites.default_currency,
      regional_date_style: input.regional_date_style,
      regional_time_style: input.regional_time_style,
      timezone: tz,
      updated_at: new Date().toISOString(),
    })
    .eq("tenant_id", input.tenantId);

  if (error) return { ok: false, error: error.message };

  const { error: tenantError } = await supabase
    .from("tenants")
    .update({ default_currency_code: currencyWrites.default_currency_code })
    .eq("id", input.tenantId);
  if (tenantError) return { ok: false, error: tenantError.message };

  revalidatePath("/settings/app/locale");
  revalidatePath("/", "layout");
  revalidatePath("/dashboard", "layout");
  revalidatePath("/settings", "layout");
  return { ok: true };
}
