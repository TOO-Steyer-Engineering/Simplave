import { redirect } from "next/navigation";

import { getServerTranslator } from "@/i18n/server";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { hasPlusAdmin } from "@/lib/plus/adminGate";
import { loadOnboardingState } from "@/lib/setup/onboarding.server";
import {
  loadOnboardingSequencesFromDbRows,
  parseOnboardingSequencesPrefs,
} from "@/lib/setup/onboarding-sequences.server";
import { loadMailAccounts } from "@/lib/mail/queries";
import {
  inferMailConnectOptionIdFromOAuth,
  type MailConnectOptionId,
} from "@/lib/mail/provider-catalog";
import { resolveOnboardingInitialStepIndex } from "@/lib/setup/onboarding-steps";
import { OnboardingWizard } from "./OnboardingWizard";

function resolveMailOAuthReturn(
  sp: { mailConnected?: string; mailError?: string; mailOAuthProvider?: string; mailOAuthStart?: string },
  dbEmail: string | null,
  dbOptionId: MailConnectOptionId | null,
): {
  connectedEmail: string | null;
  optionId: MailConnectOptionId | null;
  error: string | null;
  enableMailStep: boolean;
} {
  const oauthProvider =
    sp.mailOAuthProvider === "google" || sp.mailOAuthProvider === "microsoft"
      ? sp.mailOAuthProvider
      : sp.mailOAuthStart === "google" || sp.mailOAuthStart === "microsoft"
        ? sp.mailOAuthStart
        : null;

  const attemptedOptionId = oauthProvider
    ? inferMailConnectOptionIdFromOAuth(null, oauthProvider)
    : null;

  if (dbEmail) {
    return {
      connectedEmail: dbEmail,
      optionId: dbOptionId ?? inferMailConnectOptionIdFromOAuth(dbEmail, oauthProvider),
      error: null,
      enableMailStep: true,
    };
  }

  const error = sp.mailError?.trim() || null;
  const rawConnected = sp.mailConnected?.trim();

  let connectedEmail: string | null = null;
  if (rawConnected && rawConnected !== "1") {
    connectedEmail = rawConnected;
  }

  const optionId = connectedEmail
    ? inferMailConnectOptionIdFromOAuth(connectedEmail, oauthProvider)
    : attemptedOptionId ?? (error ? ("microsoft365_graph" as const) : null);

  return {
    connectedEmail: error ? null : connectedEmail,
    optionId,
    error,
    enableMailStep: Boolean(error || connectedEmail || sp.mailOAuthStart || oauthProvider),
  };
}

export const dynamic = "force-dynamic";

function normalizeLoadedIban(iban: string | null | undefined): string {
  const value = String(iban ?? "").trim();
  return value === "MIGRATION_PLACEHOLDER_IBAN" ? "" : value;
}

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{
    step?: string;
    mailConnected?: string;
    mailError?: string;
    mailOAuthStart?: string;
    mailOAuthProvider?: string;
  }>;
}) {
  const sp = await searchParams;
  const ctx = await requireRequestAccessContext("/auth/login");
  const tenantId = ctx.tenantId;
  if (!tenantId || !(await hasPlusAdmin().catch(() => false))) {
    redirect("/dashboard");
  }

  // Manueller Einstieg (ueber "Jetzt einrichten") ist erlaubt, solange die
  // Einrichtung nicht abgeschlossen ist — unabhaengig davon, ob schon einzelne
  // Daten (z. B. der Hauptsitz-Standort) existieren. Die Jungfraeulichkeit
  // steuert nur die automatische Weiterleitung beim ersten Login, nicht den Klick.
  const state = await loadOnboardingState(ctx.supabase, tenantId);
  if (state?.completed_at) {
    redirect("/dashboard");
  }

  const [{ data: tenant }, { data: hqLocation }, { data: primaryLegalEntity }, { data: primaryBankAccount }, { data: sequenceRows }, { data: tenantSettings }, { data: languageRows }, { data: legalFormRows }] =
    await Promise.all([
      ctx.supabase.from("tenants").select("name, default_currency_code, default_language_code").eq("id", tenantId).maybeSingle(),
      ctx.supabase
        .from("locations")
        .select("country, city")
        .eq("tenant_id", tenantId)
        .eq("type", "hq")
        .limit(1)
        .maybeSingle(),
      ctx.supabase
        .from("hr_core_legal_entities")
        .select(
          "name, country, legal_form_code, legal_form_other, vat_id, tax_no, business_id, registration_no, address_street, address_zip, address_city",
        )
        .eq("tenant_id", tenantId)
        .eq("is_primary", true)
        .limit(1)
        .maybeSingle(),
      ctx.supabase
        .from("company_bank_accounts")
        .select("account_holder, bank_name, iban, bic")
        .eq("tenant_id", tenantId)
        .eq("is_primary_company", true)
        .eq("is_active", true)
        .is("legal_entity_id", null)
        .is("location_id", null)
        .limit(1)
        .maybeSingle(),
      ctx.supabase
        .schema("core")
        .from("number_sequences")
        .select("type, format_prefix, format_infix, reset_policy")
        .eq("tenant_id", tenantId)
        .in("type", ["offer", "order", "invoice"]),
      ctx.supabase
        .from("tenant_settings")
        .select("onboarding_number_sequences")
        .eq("tenant_id", tenantId)
        .maybeSingle(),
      ctx.supabase.schema("core").from("languages").select("code, name").order("code"),
      ctx.supabase
        .schema("core")
        .from("legal_form_catalog")
        .select("country_code, code, label_i18n")
        .eq("is_active", true)
        .order("sort_order"),
    ]);

  const initialCountryCode =
    String((hqLocation as { country?: string } | null)?.country ?? "")
      .trim()
      .toUpperCase() || "DE";
  const initialCity = String((hqLocation as { city?: string } | null)?.city ?? "").trim();

  const le = primaryLegalEntity as {
    name?: string | null;
    country?: string | null;
    legal_form_code?: string | null;
    legal_form_other?: string | null;
    vat_id?: string | null;
    tax_no?: string | null;
    business_id?: string | null;
    registration_no?: string | null;
    address_street?: string | null;
    address_zip?: string | null;
    address_city?: string | null;
  } | null;

  const { resolveInitialCurrencyForCountry } = await import("@/lib/i18n/country-defaults");
  const initialCurrency = resolveInitialCurrencyForCountry(
    initialCountryCode,
    tenant?.default_currency_code,
  );

  const { locale, t } = await getServerTranslator(tenantId);

  const savedSequences =
    parseOnboardingSequencesPrefs(
      (tenantSettings as { onboarding_number_sequences?: unknown } | null)
        ?.onboarding_number_sequences,
    ) ??
    loadOnboardingSequencesFromDbRows(
      (sequenceRows as {
        type?: string;
        format_prefix?: string | null;
        format_infix?: string | null;
        reset_policy?: string | null;
      }[] | null) ?? [],
    );

  const bank = primaryBankAccount as {
    account_holder?: string | null;
    bank_name?: string | null;
    iban?: string | null;
    bic?: string | null;
  } | null;

  let initialMailConnectedEmail: string | null = null;
  let initialMailConnectOptionId: MailConnectOptionId | null = null;
  try {
    const mailAccounts = await loadMailAccounts(ctx.supabase, {
      purpose: "use",
      userId: ctx.user.id,
    });
    const oauthAccount = mailAccounts.find(
      (account) => account.provider === "microsoft365_graph" || account.provider === "google_gmail",
    );
    if (oauthAccount?.email_address) {
      initialMailConnectedEmail = String(oauthAccount.email_address).trim();
      initialMailConnectOptionId = oauthAccount.provider as MailConnectOptionId;
    }
  } catch {
    // Mail-Schema evtl. noch nicht provisioniert.
  }

  const mailOAuthReturn = resolveMailOAuthReturn(sp, initialMailConnectedEmail, initialMailConnectOptionId);
  if (mailOAuthReturn.connectedEmail) {
    initialMailConnectedEmail = mailOAuthReturn.connectedEmail;
  }
  if (mailOAuthReturn.optionId) {
    initialMailConnectOptionId = mailOAuthReturn.optionId;
  }

  const initialMailStepEnabled =
    mailOAuthReturn.enableMailStep || Boolean(initialMailConnectedEmail || mailOAuthReturn.error);

  const hasSequencePrefs = Boolean(
    savedSequences.offer.prefix.trim() ||
      savedSequences.order.prefix.trim() ||
      savedSequences.invoice.prefix.trim() ||
      savedSequences.offer.includeYear ||
      savedSequences.order.includeYear ||
      savedSequences.invoice.includeYear,
  );

  const initialStepIndex = resolveOnboardingInitialStepIndex({
    stepParam: sp.step,
    forceMailStep: Boolean(
      sp.mailConnected ||
        sp.mailError ||
        sp.mailOAuthStart ||
        initialMailConnectedEmail ||
        mailOAuthReturn.connectedEmail,
    ),
    hasPrimaryLegalEntity: Boolean(state?.has_primary_legal_entity || le?.name?.trim()),
    hasBankAccount: Boolean(
      state?.has_bank_account || normalizeLoadedIban(bank?.iban),
    ),
    hasSequencePrefs,
    hasMailAccount: Boolean(initialMailConnectedEmail),
  });

  return (
    <OnboardingWizard
      initialStepIndex={initialStepIndex}
      initialMailConnectedEmail={initialMailConnectedEmail}
      initialMailConnectOptionId={initialMailConnectOptionId}
      initialMailOauthError={mailOAuthReturn.error}
      initialMailStepEnabled={initialMailStepEnabled}
      initialCompanyName={tenant?.name ?? ""}
      initialCountryCode={initialCountryCode}
      initialCity={initialCity}
      initialCurrency={initialCurrency}
      initialLocale={tenant?.default_language_code ?? undefined}
      initialBankAccount={
        bank
          ? {
              accountHolder: String(bank.account_holder ?? "").trim(),
              bankName: String(bank.bank_name ?? "").trim(),
              iban: normalizeLoadedIban(bank.iban),
              bic: String(bank.bic ?? "").trim(),
            }
          : undefined
      }
      initialSequences={savedSequences}
      initialLegalEntity={
        le
          ? {
              name: String(le.name ?? "").trim(),
              countryCode: String(le.country ?? initialCountryCode).trim().toUpperCase() || initialCountryCode,
              legalFormCode: String(le.legal_form_code ?? "").trim(),
              legalFormOther: String(le.legal_form_other ?? "").trim(),
              vatId: String(le.vat_id ?? "").trim(),
              taxNo: String(le.tax_no ?? "").trim(),
              businessId: String(le.business_id ?? "").trim(),
              registrationNo: String(le.registration_no ?? "").trim(),
              street: String(le.address_street ?? "").trim(),
              zip: String(le.address_zip ?? "").trim(),
              city: String(le.address_city ?? initialCity).trim(),
            }
          : undefined
      }
      languages={(languageRows as { code: string; name: string }[] | null) ?? []}
      legalFormCatalog={
        (legalFormRows as { country_code: string; code: string; label_i18n: Record<string, string> }[] | null) ??
        []
      }
      uiLocale={locale}
      languageLabel={t("common.language")}
    />
  );
}
