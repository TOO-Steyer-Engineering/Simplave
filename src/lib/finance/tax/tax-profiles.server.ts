import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { suggestTaxRate, type TaxSuggestionReason } from "./suggest-tax-rate";

export type TaxRateRow = {
  id: string;
  tax_profile_id: string;
  code: string;
  label: string;
  rate_bp: number;
  is_active: boolean;
  is_default: boolean;
  category_code: string;
  invoice_note: string | null;
  sort_order: number;
};

export type TaxProfileRow = {
  id: string;
  country_code: string;
  name: string;
  is_default: boolean;
  small_business: boolean;
  small_business_note: string | null;
};

export type TaxRateOption = {
  id: string;
  label: string;
  rateBp: number;
  category: string;
  isDefault: boolean;
  invoiceNote: string | null;
};

export type DocumentTaxContext = {
  profileId: string | null;
  countryCode: string | null;
  smallBusiness: boolean;
  smallBusinessNote: string | null;
  rates: TaxRateOption[];
  suggestedRateId: string | null;
  suggestionReason: TaxSuggestionReason | null;
};

const RATE_COLUMNS =
  "id, tax_profile_id, code, label, rate_bp, is_active, is_default, category_code, invoice_note, sort_order";
const PROFILE_COLUMNS = "id, country_code, name, is_default, small_business, small_business_note";

export async function loadTaxProfiles(supabase: SupabaseClient): Promise<{
  profiles: TaxProfileRow[];
  rates: TaxRateRow[];
  companyProfileId: string | null;
}> {
  const [profilesRes, ratesRes, settingsRes] = await Promise.all([
    supabase.schema("finance_plus").from("tax_profiles").select(PROFILE_COLUMNS).order("country_code"),
    supabase
      .schema("finance_plus")
      .from("tax_rates")
      .select(RATE_COLUMNS)
      .order("sort_order")
      .order("rate_bp", { ascending: false }),
    supabase.from("tenant_settings").select("country_code, default_tax_profile_id").maybeSingle(),
  ]);
  const profiles = (profilesRes.data ?? []) as TaxProfileRow[];
  const rates = (ratesRes.data ?? []) as TaxRateRow[];
  const settings = settingsRes.data as { country_code: string | null; default_tax_profile_id: string | null } | null;
  return { profiles, rates, companyProfileId: resolveCompanyProfileId(profiles, settings) };
}

/** Profil für Belege: eingestelltes Firmenprofil, sonst Land der Firma, sonst Standard, sonst das erste. */
export function resolveCompanyProfileId(
  profiles: TaxProfileRow[],
  settings: { country_code: string | null; default_tax_profile_id: string | null } | null,
): string | null {
  if (settings?.default_tax_profile_id && profiles.some((p) => p.id === settings.default_tax_profile_id)) {
    return settings.default_tax_profile_id;
  }
  const country = settings?.country_code?.trim().toUpperCase();
  return (
    (country ? profiles.find((p) => p.country_code === country)?.id : undefined) ??
    profiles.find((p) => p.is_default)?.id ??
    profiles[0]?.id ??
    null
  );
}

export function toRateOptions(rates: TaxRateRow[], profileId: string | null): TaxRateOption[] {
  return rates
    .filter((r) => r.tax_profile_id === profileId && r.is_active)
    .map((r) => ({
      id: r.id,
      label: r.label,
      rateBp: r.rate_bp,
      category: r.category_code,
      isDefault: r.is_default,
      invoiceNote: r.invoice_note,
    }));
}

/** Steuerkontext eines Belegs: Sätze des Firmenprofils und Vorschlag für den Kunden. */
export async function loadDocumentTaxContext(
  supabase: SupabaseClient,
  customer: { countryCode: string | null; vatId: string | null } | null,
): Promise<DocumentTaxContext> {
  const { profiles, rates, companyProfileId } = await loadTaxProfiles(supabase);
  const profile = profiles.find((p) => p.id === companyProfileId) ?? null;
  const options = toRateOptions(rates, companyProfileId);
  if (!profile) {
    return {
      profileId: null,
      countryCode: null,
      smallBusiness: false,
      smallBusinessNote: null,
      rates: [],
      suggestedRateId: null,
      suggestionReason: null,
    };
  }
  const suggestion = suggestTaxRate({
    sellerCountry: profile.country_code,
    customerCountry: customer?.countryCode ?? null,
    customerVatId: customer?.vatId ?? null,
    rates: options.map((o) => ({ id: o.id, rateBp: o.rateBp, category: o.category, isDefault: o.isDefault })),
  });
  return {
    profileId: profile.id,
    countryCode: profile.country_code,
    smallBusiness: profile.small_business,
    smallBusinessNote: profile.small_business_note,
    rates: options,
    suggestedRateId: profile.small_business ? null : (suggestion.rate?.id ?? null),
    suggestionReason: profile.small_business ? null : suggestion.reason,
  };
}
