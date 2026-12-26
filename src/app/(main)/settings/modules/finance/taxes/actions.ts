"use server";

import { revalidatePath } from "next/cache";

import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { DACH_COUNTRY_CODES, taxProfileTemplate, type TaxCategoryCode } from "@/lib/finance/tax/tax-templates";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { hasPlusAdmin } from "@/lib/plus/adminGate";
import { Routes } from "@/lib/routes";

export type TaxActionResult = { ok: true } | { ok: false; error: string };

export type TaxRateInput = {
  id?: string | null;
  label: string;
  category: TaxCategoryCode;
  /** Prozent, z. B. 19 oder 8.1 */
  ratePercent: number;
  isDefault: boolean;
  isActive: boolean;
  invoiceNote: string | null;
};

const CATEGORIES = new Set(["S", "AA", "E", "AE", "K", "G", "Z", "O"]);

async function context() {
  const supabase = await createClient();
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  // Wie die RLS der Steuertabellen: finance.manage oder Admin.
  const allowed = (await hasAnyPermission(supabase, ["finance.manage"])) || (await hasPlusAdmin());
  if (!allowed) throw new Error("forbidden");
  const { data: tenantId } = await supabase.rpc("current_tenant_id");
  if (!tenantId) throw new Error("no_tenant");
  return { supabase, tenantId: tenantId as string };
}

function done(): TaxActionResult {
  revalidatePath(Routes.settings.modules.finance.taxes);
  return { ok: true };
}

function fail(error: unknown): TaxActionResult {
  return { ok: false, error: error instanceof Error ? error.message : String(error) };
}

function rateLabel(t: (key: string) => string, category: string, rateBp: number): string {
  const kind = t(`settings.taxes.category.${category}`);
  return category === "S" || category === "AA" ? `${kind} ${(rateBp / 100).toLocaleString("de-DE")} %` : kind;
}

async function createProfileFromTemplate(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  countryCode: string,
  fallbackRatePercent: number | null,
): Promise<string> {
  const code = countryCode.trim().toUpperCase();
  const { t } = await getServerTranslator();
  const { data: existing } = await supabase
    .schema("finance_plus")
    .from("tax_profiles")
    .select("id")
    .eq("country_code", code)
    .maybeSingle();
  if (existing) return existing.id as string;

  const template = taxProfileTemplate(code);
  const { data: country } = await supabase.schema("core").from("countries").select("name").eq("code", code).maybeSingle();
  const { data: profile, error } = await supabase
    .schema("finance_plus")
    .from("tax_profiles")
    .insert({
      tenant_id: tenantId,
      country_code: code,
      name: (country?.name as string | undefined) ?? code,
      small_business_note: template?.smallBusinessNote ?? null,
    })
    .select("id")
    .single();
  if (error || !profile) throw new Error(error?.message ?? "profile_insert_failed");

  const rates = template?.rates ?? [
    { category: "S" as const, rateBp: Math.round((fallbackRatePercent ?? 0) * 100), isDefault: true },
  ];
  const { error: ratesError } = await supabase.schema("finance_plus").from("tax_rates").insert(
    rates.map((rate, index) => ({
      tenant_id: tenantId,
      tax_profile_id: profile.id,
      code: `${rate.category}${rate.rateBp}`,
      label: rateLabel(t, rate.category, rate.rateBp),
      rate_bp: rate.rateBp,
      category_code: rate.category,
      invoice_note: "invoiceNote" in rate ? (rate.invoiceNote ?? null) : null,
      is_default: Boolean(rate.isDefault),
      is_active: true,
      sort_order: index,
    })),
  );
  if (ratesError) throw new Error(ratesError.message);
  return profile.id as string;
}

export async function addTaxProfileAction(input: {
  countryCode: string;
  ratePercent?: number | null;
}): Promise<TaxActionResult> {
  try {
    const { supabase, tenantId } = await context();
    if (!/^[A-Za-z]{2}$/.test(input.countryCode)) return { ok: false, error: "country_invalid" };
    if (!taxProfileTemplate(input.countryCode)) {
      const rate = Number(input.ratePercent);
      if (!Number.isFinite(rate) || rate < 0 || rate > 100) return { ok: false, error: "rate_invalid" };
    }
    await createProfileFromTemplate(supabase, tenantId, input.countryCode, input.ratePercent ?? null);
    return done();
  } catch (error) {
    return fail(error);
  }
}

export async function loadDachTemplatesAction(): Promise<TaxActionResult> {
  try {
    const { supabase, tenantId } = await context();
    for (const code of DACH_COUNTRY_CODES) {
      await createProfileFromTemplate(supabase, tenantId, code, null);
    }
    return done();
  } catch (error) {
    return fail(error);
  }
}

/** Profil, nach dem Belege rechnen (Firmensitz). */
export async function setCompanyTaxProfileAction(profileId: string): Promise<TaxActionResult> {
  try {
    const { supabase, tenantId } = await context();
    const { data: profile } = await supabase
      .schema("finance_plus")
      .from("tax_profiles")
      .select("id")
      .eq("id", profileId)
      .maybeSingle();
    if (!profile) return { ok: false, error: "not_found" };
    const { error } = await supabase
      .from("tenant_settings")
      .update({ default_tax_profile_id: profileId })
      .eq("tenant_id", tenantId);
    if (error) return { ok: false, error: error.message };
    await supabase.schema("finance_plus").from("tax_profiles").update({ is_default: false }).neq("id", profileId);
    await supabase.schema("finance_plus").from("tax_profiles").update({ is_default: true }).eq("id", profileId);
    return done();
  } catch (error) {
    return fail(error);
  }
}

export async function saveTaxProfileAction(input: {
  profileId: string;
  smallBusiness: boolean;
  smallBusinessNote: string | null;
  rates: TaxRateInput[];
}): Promise<TaxActionResult> {
  try {
    const { supabase, tenantId } = await context();
    const rates = input.rates.map((rate) => ({ ...rate, label: rate.label.trim() }));
    if (rates.some((r) => !r.label)) return { ok: false, error: "label_required" };
    if (rates.some((r) => !CATEGORIES.has(r.category))) return { ok: false, error: "category_invalid" };
    if (rates.some((r) => !Number.isFinite(r.ratePercent) || r.ratePercent < 0 || r.ratePercent > 100)) {
      return { ok: false, error: "rate_invalid" };
    }
    const defaults = rates.filter((r) => r.isDefault && r.isActive);
    if (rates.some((r) => r.isActive) && defaults.length !== 1) return { ok: false, error: "default_required" };

    const { data: profile } = await supabase
      .schema("finance_plus")
      .from("tax_profiles")
      .select("id")
      .eq("id", input.profileId)
      .maybeSingle();
    if (!profile) return { ok: false, error: "not_found" };

    const note = input.smallBusinessNote?.trim() || null;
    if (input.smallBusiness && !note) return { ok: false, error: "small_business_note_required" };
    const { error: profileError } = await supabase
      .schema("finance_plus")
      .from("tax_profiles")
      .update({ small_business: input.smallBusiness, small_business_note: note })
      .eq("id", input.profileId);
    if (profileError) return { ok: false, error: profileError.message };

    // Erst alle Standard-Kennzeichen lösen (eindeutiger Index), dann schreiben.
    await supabase.schema("finance_plus").from("tax_rates").update({ is_default: false }).eq("tax_profile_id", input.profileId);
    for (const [index, rate] of rates.entries()) {
      const rateBp = Math.round(rate.ratePercent * 100);
      const row = {
        label: rate.label,
        category_code: rate.category,
        rate_bp: rateBp,
        code: `${rate.category}${rateBp}`,
        is_default: rate.isDefault && rate.isActive,
        is_active: rate.isActive,
        invoice_note: rate.invoiceNote?.trim() || null,
        sort_order: index,
      };
      const result = rate.id
        ? await supabase
            .schema("finance_plus")
            .from("tax_rates")
            .update(row)
            .eq("id", rate.id)
            .eq("tax_profile_id", input.profileId)
        : await supabase
            .schema("finance_plus")
            .from("tax_rates")
            .insert({ ...row, tenant_id: tenantId, tax_profile_id: input.profileId });
      if (result.error) return { ok: false, error: result.error.message };
    }
    return done();
  } catch (error) {
    return fail(error);
  }
}

export async function deleteTaxProfileAction(profileId: string): Promise<TaxActionResult> {
  try {
    const { supabase } = await context();
    const { data: settings } = await supabase.from("tenant_settings").select("default_tax_profile_id").maybeSingle();
    if (settings?.default_tax_profile_id === profileId) return { ok: false, error: "company_profile_protected" };
    const { error } = await supabase.schema("finance_plus").from("tax_profiles").delete().eq("id", profileId);
    if (error) return { ok: false, error: error.message };
    return done();
  } catch (error) {
    return fail(error);
  }
}
