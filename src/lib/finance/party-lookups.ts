"use server";

import { createClient } from "@/lib/database/server";

export type CurrencyOption = { code: string; name: string; symbol: string };
export type LanguageOption = { code: string; name: string };
export type SiteOption = { id: string; code: string; name: string };

export type PartyLookups = {
  currencies: CurrencyOption[];
  languages: LanguageOption[];
  sites: SiteOption[];
};

/**
 * Loads the reference data needed by the customer/vendor dialogs. Currencies and
 * languages are global seed tables; sites are tenant-scoped via RLS.
 */
export async function loadPartyLookups(): Promise<PartyLookups> {
  const supabase = await createClient();

  const [currencyRes, languageRes, siteRes] = await Promise.all([
    supabase.schema("core").from("currencies").select("code, name, symbol").order("code"),
    supabase.schema("core").from("languages").select("code, name").order("code"),
    supabase.schema("core").from("sites").select("id, code, name").eq("is_active", true).order("name"),
  ]);

  return {
    currencies: (currencyRes.data as CurrencyOption[] | null) ?? [],
    languages: (languageRes.data as LanguageOption[] | null) ?? [],
    sites: (siteRes.data as SiteOption[] | null) ?? [],
  };
}
