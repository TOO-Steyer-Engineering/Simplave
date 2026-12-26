import { unstable_noStore } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeTenantDefaultLocaleForSelect } from "@/i18n/normalizeTenantDefaultLocale";
import type { EffectiveRegionalSettings, RegionalDateStyle, RegionalTimeStyle } from "./types";
import { FALLBACK_EFFECTIVE_REGIONAL, isValidTimezone } from "./types";

function coerceDateStyle(v: string | null | undefined): RegionalDateStyle {
  return v === "short" || v === "medium" || v === "long" ? v : "medium";
}

function coerceTimeStyle(v: string | null | undefined): RegionalTimeStyle {
  return v === "short" || v === "medium" ? v : "short";
}

/**
 * Lädt Mandanten-Regional-Defaults für Formatierung (ohne Session-Sprach-Override).
 * Schreibt nicht; für PDF/Export/Server-UI identisch verwenden.
 */
export async function loadEffectiveRegionalSettings(
  supabase: SupabaseClient,
  tenantId: string | null | undefined
): Promise<EffectiveRegionalSettings> {
  unstable_noStore();
  if (!tenantId) {
    return { ...FALLBACK_EFFECTIVE_REGIONAL };
  }

  const [{ data: ts }, { data: tenantRow }] = await Promise.all([
    supabase
      .from("tenant_settings")
      .select("default_locale, default_currency, regional_date_style, regional_time_style, timezone")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    supabase.from("tenants").select("default_currency_code").eq("id", tenantId).maybeSingle(),
  ]);

  const row = ts as {
    default_locale?: string | null;
    default_currency?: string | null;
    regional_date_style?: string | null;
    regional_time_style?: string | null;
    timezone?: string | null;
  } | null;

  const intlLocale = normalizeTenantDefaultLocaleForSelect(row?.default_locale ?? null);

  const settingsCur = (row?.default_currency ?? "").trim().toUpperCase();
  const tenantCur = ((tenantRow as { default_currency_code?: string | null } | null)?.default_currency_code ?? "")
    .trim()
    .toUpperCase();
  const defaultCurrencyCode =
    /^[A-Z]{3}$/.test(settingsCur) ? settingsCur : /^[A-Z]{3}$/.test(tenantCur) ? tenantCur : "EUR";

  const rawTz = (row?.timezone ?? "").trim();
  return {
    intlLocale,
    defaultCurrencyCode,
    dateStyle: coerceDateStyle(row?.regional_date_style ?? undefined),
    timeStyle: coerceTimeStyle(row?.regional_time_style ?? undefined),
    timezone: isValidTimezone(rawTz) ? rawTz : FALLBACK_EFFECTIVE_REGIONAL.timezone,
  };
}
