"use server";

/**
 * Server-Actions des First-Run-Onboarding-Assistenten.
 * Jede Action: Admin-Guard + Tenant aus der Session; Schreibzugriffe laufen
 * ueber den tenant-scoped Client (RLS). Der Assistent ist bewusst kompakt —
 * Detailpflege passiert spaeter in den regulaeren Einstellungsseiten.
 */

import { revalidatePath } from "next/cache";

import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import { hasPlusAdmin } from "@/lib/plus/adminGate";
import { getRuntimeMailServiceConfig } from "@/lib/database/runtime.server";
import { encryptMailSecret } from "@/lib/mail/crypto";
import { ensureDefaultNumberSequences } from "@/lib/sequences/ensure-defaults.server";
import type { OnboardingSequenceConfig, OnboardingSequenceType } from "@/lib/sequences/prefix-suggestions";
import {
  buildRemainingSequenceUpdates,
  inferIncludeYearConsensus,
  inferSequenceRegion,
} from "@/lib/sequences/region-packs";
import { normalizeOnboardingSequences } from "@/lib/setup/onboarding-sequences.server";
import { ensureCurrencyInCatalog } from "@/lib/i18n/ensure-catalog-currency.server";
import { buildOnboardingRegionalSettingsPayload } from "@/lib/regional/persist-regional-defaults";
import { DEFAULT_TENANT_QUOTA } from "@/lib/setup/installation-limits";

type ActionResult = { ok: true } | { ok: false; error: string };

async function resolveTenantLocaleCode(
  supabase: Awaited<ReturnType<typeof createClient>>,
  locale: string,
): Promise<string> {
  const normalized = locale?.includes("-")
    ? locale
    : locale === "en"
      ? "en-US"
      : "de-DE";
  const { data } = await supabase
    .schema("core")
    .from("languages")
    .select("code")
    .eq("code", normalized)
    .maybeSingle();
  if (data?.code) return normalized;
  if (normalized.startsWith("en")) return "en-US";
  return "de-DE";
}

async function requireOnboardingContext(): Promise<
  { supabase: Awaited<ReturnType<typeof createClient>>; tenantId: string } | { error: string }
> {
  if (!(await hasPlusAdmin().catch(() => false))) return { error: "forbidden" };
  const tenantId = await getSessionTenantId();
  if (!tenantId) return { error: "no tenant" };
  return { supabase: await createClient(), tenantId };
}

// ── Schritt 1: Unternehmen ───────────────────────────
export async function saveOnboardingCompany(input: {
  companyName: string;
  countryCode: string;
  locale: string;
  currencyCode: string;
}): Promise<ActionResult> {
  const ctx = await requireOnboardingContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, tenantId } = ctx;

  const name = input.companyName.trim();
  if (!name) return { ok: false, error: "companyName required" };

  const currencyCode = (input.currencyCode || "EUR").trim().toUpperCase();
  const ensured = await ensureCurrencyInCatalog(supabase, currencyCode);
  if (!ensured.ok) return { ok: false, error: ensured.error };

  const locale = await resolveTenantLocaleCode(supabase, input.locale);

  const { error: tenantError } = await supabase
    .from("tenants")
    .update({
      name,
      default_currency_code: currencyCode,
      default_language_code: locale,
    })
    .eq("id", tenantId);
  if (tenantError) return { ok: false, error: tenantError.message };

  const { error: settingsError } = await supabase
    .from("tenant_settings")
    .upsert(
      buildOnboardingRegionalSettingsPayload({
        tenantId,
        locale,
        currencyCode,
        countryCode: input.countryCode,
      }),
      { onConflict: "tenant_id" },
    );
  if (settingsError) return { ok: false, error: settingsError.message };

  revalidatePath("/onboarding");

  // HQ-Standort: vorhandenen HQ oder „Hauptsitz“ aktualisieren / sonst anlegen.
  // Nach Soft-Resets existiert oft noch „Hauptsitz“ ohne type=hq — Insert würde
  // an locations_tenant_id_name_key scheitern.
  const { data: existingHq } = await supabase
    .from("locations")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("type", "hq")
    .limit(1)
    .maybeSingle();

  const { data: existingByName } = existingHq
    ? { data: null }
    : await supabase
        .from("locations")
        .select("id")
        .eq("tenant_id", tenantId)
        .eq("name", "Hauptsitz")
        .limit(1)
        .maybeSingle();

  const locationId = existingHq?.id ?? existingByName?.id ?? null;
  if (locationId) {
    const { error: locationError } = await supabase
      .from("locations")
      .update({
        type: "hq",
        country: input.countryCode || "DE",
      })
      .eq("id", locationId);
    if (locationError) return { ok: false, error: locationError.message };
  } else {
    const { error: locationError } = await supabase.from("locations").insert({
      tenant_id: tenantId,
      name: "Hauptsitz",
      type: "hq",
      country: input.countryCode || "DE",
    });
    if (locationError) return { ok: false, error: locationError.message };
  }

  return { ok: true };
}

// ── Schritt 2: Rechtstraeger ─────────────────────────
export async function saveOnboardingLegalEntity(input: {
  name: string;
  countryCode: string;
  legalFormCode: string;
  legalFormOther: string;
  vatId: string;
  taxNo: string;
  businessId: string;
  registrationNo: string;
  street: string;
  zip: string;
  city: string;
}): Promise<ActionResult> {
  const ctx = await requireOnboardingContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, tenantId } = ctx;

  const name = input.name.trim();
  if (!name) return { ok: false, error: "name required" };

  // Primary, sonst Zeile mit gleichem Namen (Soft-Reset demoted is_primary oft
  // ohne die Zeile zu löschen → Insert trifft legal_entities_tenant_id_name_key).
  const { data: existingPrimary } = await supabase
    .from("hr_core_legal_entities")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("is_primary", true)
    .limit(1)
    .maybeSingle();

  const { data: existingByName } = existingPrimary
    ? { data: null }
    : await supabase
        .from("hr_core_legal_entities")
        .select("id")
        .eq("tenant_id", tenantId)
        .eq("name", name)
        .limit(1)
        .maybeSingle();

  const existingId = existingPrimary?.id ?? existingByName?.id ?? null;

  const profile = (await import("@/lib/i18n/country-legal-entity-profile")).getCountryLegalEntityProfile(
    input.countryCode,
  );
  const allowedTaxKeys = new Set(profile.taxFields.map((f) => f.key));

  const catalogCode = input.legalFormCode.trim().toUpperCase();
  const otherText = input.legalFormOther.trim();
  const useCatalogCode = catalogCode.length > 0;

  const row = {
    name,
    country: input.countryCode || "DE",
    legal_form_code: useCatalogCode ? catalogCode : null,
    legal_form_other: useCatalogCode ? null : otherText || null,
    vat_id: allowedTaxKeys.has("vat_id") ? input.vatId.trim() || null : null,
    tax_no: allowedTaxKeys.has("tax_no") ? input.taxNo.trim() || null : null,
    business_id: allowedTaxKeys.has("business_id") ? input.businessId.trim() || null : null,
    registration_no: allowedTaxKeys.has("registration_no")
      ? input.registrationNo.trim() || null
      : null,
    address_street: input.street.trim() || null,
    address_zip: input.zip.trim() || null,
    address_city: input.city.trim() || null,
    is_primary: true,
    is_active: true,
  };

  let resolvedId = existingId;
  if (existingId) {
    const { error } = await supabase.from("hr_core_legal_entities").update(row).eq("id", existingId);
    if (error) return { ok: false, error: error.message };
  } else {
    const { data: inserted, error } = await supabase
      .from("hr_core_legal_entities")
      .insert({ tenant_id: tenantId, ...row })
      .select("id")
      .single();
    if (error || !inserted) return { ok: false, error: error?.message ?? "insert failed" };
    resolvedId = inserted.id as string;
  }

  const { error: tenantNameError } = await supabase.from("tenants").update({ name }).eq("id", tenantId);
  if (tenantNameError) return { ok: false, error: tenantNameError.message };

  const { error: settingsNameError } = await supabase.from("tenant_settings").upsert(
    {
      tenant_id: tenantId,
      legal_name: name,
      country_code: input.countryCode || "DE",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id" },
  );
  if (settingsNameError) return { ok: false, error: settingsNameError.message };

  revalidatePath("/onboarding");

  const city = input.city.trim() || null;
  const country = input.countryCode || "DE";
  const { data: existingHq } = await supabase
    .from("locations")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("type", "hq")
    .limit(1)
    .maybeSingle();
  if (existingHq) {
    const { error: locationError } = await supabase
      .from("locations")
      .update({
        name,
        city,
        country,
        street: input.street.trim() || null,
        postal_code: input.zip.trim() || null,
        legal_entity_id: resolvedId,
      })
      .eq("id", existingHq.id);
    if (locationError) return { ok: false, error: locationError.message };
  }

  return { ok: true };
}

// ── Schritt 3: Bankverbindung ────────────────────────
export async function saveOnboardingBankAccount(input: {
  accountHolder: string;
  iban: string;
  bic: string;
  bankName: string;
  currencyCode?: string;
}): Promise<ActionResult> {
  const ctx = await requireOnboardingContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, tenantId } = ctx;

  const iban = input.iban.replace(/\s+/g, "").toUpperCase();
  if (!input.accountHolder.trim() || !iban || !input.bankName.trim()) {
    return { ok: false, error: "accountHolder, iban, bankName required" };
  }

  // Aktives Primary-Konto, sonst demotetes/inaktives Konto mit gleicher IBAN.
  const { data: existingPrimary } = await supabase
    .from("company_bank_accounts")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("is_primary_company", true)
    .eq("is_active", true)
    .is("legal_entity_id", null)
    .is("location_id", null)
    .limit(1)
    .maybeSingle();

  const { data: existingByIban } = existingPrimary
    ? { data: null }
    : await supabase
        .from("company_bank_accounts")
        .select("id")
        .eq("tenant_id", tenantId)
        .eq("iban", iban)
        .limit(1)
        .maybeSingle();

  const existingId = existingPrimary?.id ?? existingByIban?.id ?? null;

  const row = {
    account_holder: input.accountHolder.trim(),
    bank_name: input.bankName.trim(),
    iban,
    bic: input.bic.replace(/\s+/g, "").toUpperCase() || null,
    currency_code: (input.currencyCode || "EUR").trim().toUpperCase(),
    is_primary_company: true,
    is_active: true,
  };

  const { error } = existingId
    ? await supabase.from("company_bank_accounts").update(row).eq("id", existingId)
    : await supabase.from("company_bank_accounts").insert({
        tenant_id: tenantId,
        account_label: "Hauptkonto",
        ...row,
      });
  if (error) return { ok: false, error: error.message };

  revalidatePath("/onboarding");
  return { ok: true };
}

// ── Schritt 4: Nummernkreise ─────────────────────────
export async function saveOnboardingSequences(input: {
  sequences: Partial<Record<OnboardingSequenceType, OnboardingSequenceConfig>>;
}): Promise<ActionResult> {
  const ctx = await requireOnboardingContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, tenantId } = ctx;

  try {
    await ensureDefaultNumberSequences(supabase);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }

  const normalized = normalizeOnboardingSequences(input.sequences);

  const { error: prefsError } = await supabase.from("tenant_settings").upsert(
    {
      tenant_id: tenantId,
      onboarding_number_sequences: normalized,
    },
    { onConflict: "tenant_id" },
  );
  if (prefsError) return { ok: false, error: prefsError.message };

  const service = await createServiceRoleClient();
  const currentYear = new Date().getFullYear();

  for (const type of ["offer", "order", "invoice"] as const) {
    const config = normalized[type];
    const includeYear = config.includeYear;
    const update: {
      format_infix: string;
      reset_policy: string;
      year: number | null;
      format_prefix?: string;
    } = {
      format_infix: includeYear ? "{YYYY}-" : "",
      reset_policy: includeYear ? "yearly" : "never",
      year: includeYear ? currentYear : null,
    };
    if (config.prefix) {
      update.format_prefix = config.prefix;
    }
    const { error } = await service
      .schema("core")
      .from("number_sequences")
      .update(update)
      .eq("tenant_id", tenantId)
      .eq("type", type)
      .is("site_id", null);
    if (error) return { ok: false, error: error.message };
  }

  const inferredRegion = inferSequenceRegion(normalized);
  if (inferredRegion) {
    const yearConsensus = inferIncludeYearConsensus(normalized);
    const remainingUpdates = buildRemainingSequenceUpdates(
      inferredRegion,
      yearConsensus,
      currentYear,
    );
    for (const { type, update } of remainingUpdates) {
      const { error } = await service
        .schema("core")
        .from("number_sequences")
        .update(update)
        .eq("tenant_id", tenantId)
        .eq("type", type)
        .is("site_id", null);
      if (error) return { ok: false, error: error.message };
    }
  }

  revalidatePath("/onboarding");
  return { ok: true };
}

// ── Schritt 5: Limits ────────────────────────────────
export async function saveOnboardingLimits(_input?: { tenantQuota: number }): Promise<ActionResult> {
  const ctx = await requireOnboardingContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const quota = DEFAULT_TENANT_QUOTA;
  const service = await createServiceRoleClient();
  const { error } = await service
    .from("installation_settings")
    .update({ tenant_quota: quota })
    .gte("tenant_quota", 0); // einzige Zeile der Installation
  if (error) return { ok: false, error: error.message };
  revalidatePath("/onboarding");
  return { ok: true };
}

// ── Schritt 6: E-Mail-Konto (optional) ───────────────
export async function saveOnboardingMailAccount(input: {
  provider: "ews" | "imap_smtp";
  displayName: string;
  emailAddress: string;
  ewsUrl: string;
  authMethod: "basic" | "ntlm";
  imapHost: string;
  imapPort: string;
  smtpHost: string;
  smtpPort: string;
  username: string;
  password: string;
}): Promise<ActionResult> {
  const ctx = await requireOnboardingContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, tenantId } = ctx;

  if (!input.displayName.trim() || !input.emailAddress.trim()) {
    return { ok: false, error: "displayName, emailAddress required" };
  }

  let credentialsEncrypted: string | null = null;
  if (input.username || input.password) {
    const mailConfig = await getRuntimeMailServiceConfig();
    if (!mailConfig?.credentialsKey) {
      return { ok: false, error: "Mail-Service noch nicht provisioniert (Credentials-Key fehlt)." };
    }
    credentialsEncrypted = encryptMailSecret(
      JSON.stringify({ username: input.username, password: input.password }),
      mailConfig.credentialsKey,
    );
  }

  const { error } = await supabase
    .schema("mail")
    .from("email_accounts")
    .insert({
      tenant_id: tenantId,
      kind: "personal",
      provider: input.provider,
      display_name: input.displayName.trim(),
      email_address: input.emailAddress.trim().toLowerCase(),
      ews_url: input.provider === "ews" ? input.ewsUrl.trim() || null : null,
      auth_method: input.provider === "ews" ? input.authMethod : "basic",
      imap_host: input.provider === "imap_smtp" ? input.imapHost.trim() || null : null,
      imap_port: input.provider === "imap_smtp" && input.imapPort ? Number(input.imapPort) : null,
      smtp_host: input.provider === "imap_smtp" ? input.smtpHost.trim() || null : null,
      smtp_port: input.provider === "imap_smtp" && input.smtpPort ? Number(input.smtpPort) : null,
      credentials_encrypted: credentialsEncrypted,
      status: "pending",
    });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// ── Abschluss ────────────────────────────────────────
export async function completeOnboarding(): Promise<ActionResult> {
  const ctx = await requireOnboardingContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, tenantId } = ctx;

  const { error } = await supabase
    .from("tenant_settings")
    .upsert(
      { tenant_id: tenantId, onboarding_completed_at: new Date().toISOString() },
      { onConflict: "tenant_id" },
    );
  if (error) return { ok: false, error: error.message };

  revalidatePath("/dashboard");
  return { ok: true };
}
