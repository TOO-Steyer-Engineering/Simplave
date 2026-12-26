"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { useI18n } from "@/i18n/I18nProvider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formFieldTriggerClassName } from "@/components/ui/form-field-styles";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CountryCombobox } from "@/components/system/CountryCombobox";
import { CurrencyCombobox } from "@/components/system/CurrencyCombobox";
import type { LanguageOption } from "@/components/system/LanguageCombobox";
import { BrandWordmark } from "@/components/brand/BrandLogo";
import { OnboardingLocaleSwitcher } from "@/components/setup/OnboardingLocaleSwitcher";
import { OnboardingMailStep,
  type OnboardingMailManualForm,
} from "@/components/onboarding/OnboardingMailStep";
import { SequencePrefixCombobox } from "@/components/onboarding/SequencePrefixCombobox";
import { DEFAULT_SEQUENCE_PRESETS } from "@/lib/sequences/default-presets";
import { getDefaultCurrencyForCountry, resolveCountryDefaults } from "@/lib/i18n/country-defaults";
import {
  getCountryLegalEntityProfile,
  legalFormsForCountry,
  resolveDefaultLegalFormCode,
  resolveLegalFormLabel,
  type LegalEntityTaxFieldKey,
  type LegalFormCatalogItem,
} from "@/lib/i18n/country-legal-entity-profile";
import {
  EMPTY_ONBOARDING_SEQUENCES,
  getSequencePrefixOptionGroups,
  type OnboardingSequenceConfig,
} from "@/lib/sequences/prefix-suggestions";
import {
  ONBOARDING_STEP_SLUGS,
  replaceOnboardingStepInBrowserUrl,
  type OnboardingStepSlug,
} from "@/lib/setup/onboarding-steps";

import {
  completeOnboarding,
  saveOnboardingBankAccount,
  saveOnboardingCompany,
  saveOnboardingLegalEntity,
  saveOnboardingLimits,
  saveOnboardingMailAccount,
  saveOnboardingSequences,
} from "./actions";

import type { MailConnectOptionId } from "@/lib/mail/provider-catalog";
import { cn } from "@/lib/utils";

const STEP_IDS = ONBOARDING_STEP_SLUGS;
type StepId = OnboardingStepSlug;

type ActionResult = { ok: true } | { ok: false; error: string };

export function OnboardingWizard({
  initialCompanyName,
  initialCountryCode,
  initialCity,
  initialCurrency,
  initialLocale,
  initialLegalEntity,
  initialBankAccount,
  initialSequences,
  initialStepIndex,
  initialMailConnectedEmail,
  initialMailConnectOptionId,
  initialMailOauthError,
  initialMailStepEnabled,
  languages,
  legalFormCatalog,
  uiLocale,
  languageLabel,
}: {
  initialCompanyName: string;
  initialCountryCode: string;
  initialCity: string;
  initialCurrency: string;
  initialLocale?: string;
  initialLegalEntity?: {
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
  };
  initialBankAccount?: {
    accountHolder: string;
    bankName: string;
    iban: string;
    bic: string;
  };
  initialSequences?: Record<"offer" | "order" | "invoice", OnboardingSequenceConfig>;
  initialStepIndex?: number;
  initialMailConnectedEmail?: string | null;
  initialMailConnectOptionId?: MailConnectOptionId | null;
  initialMailOauthError?: string | null;
  initialMailStepEnabled?: boolean;
  languages: LanguageOption[];
  legalFormCatalog: LegalFormCatalogItem[];
  uiLocale: string;
  languageLabel: string;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(initialStepIndex ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  const goToStep = (index: number) => {
    const clamped = Math.min(STEP_IDS.length - 1, Math.max(0, index));
    setStepIndex(clamped);
    replaceOnboardingStepInBrowserUrl(clamped);
  };

  useEffect(() => {
    replaceOnboardingStepInBrowserUrl(stepIndex);
    const sp = new URLSearchParams(window.location.search);
    if (
      !sp.has("mailConnected") &&
      !sp.has("mailError") &&
      !sp.has("mailOAuthStart") &&
      !sp.has("mailOAuthProvider")
    ) {
      return;
    }
    sp.delete("mailConnected");
    sp.delete("mailError");
    sp.delete("mailOAuthStart");
    sp.delete("mailOAuthProvider");
    sp.delete("publicOrigin");
    sp.delete("returnTo");
    if (!sp.has("step")) {
      sp.set("step", String(stepIndex + 1));
    }
    const qs = sp.toString();
    window.history.replaceState({}, "", qs ? `/onboarding?${qs}` : "/onboarding");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- einmalig nach OAuth-Rueckkehr
  }, []);

  const initialDefaults = resolveCountryDefaults(initialCountryCode, languages);
  const fallbackLocale =
    languages.find((l) => l.code === "de-DE")?.code ?? languages[0]?.code ?? "de-DE";
  const resolvedLocale =
    initialLocale && languages.some((l) => l.code === initialLocale)
      ? initialLocale
      : languages.length > 0
        ? initialDefaults.locale
        : fallbackLocale;

  const legalEntityCountry = initialLegalEntity?.countryCode || initialCountryCode;

  // Formularzustand aller Schritte (kompakt, ein State-Objekt)
  const [company, setCompany] = useState({
    companyName: initialCompanyName,
    countryCode: initialCountryCode,
    locale: resolvedLocale,
    currencyCode: initialCurrency || initialDefaults.currencyCode,
  });
  const [legalEntity, setLegalEntity] = useState({
    name: initialLegalEntity?.name || initialCompanyName,
    countryCode: legalEntityCountry,
    legalFormCode:
      initialLegalEntity?.legalFormCode ||
      resolveDefaultLegalFormCode(legalEntityCountry, legalFormCatalog),
    legalFormOther: initialLegalEntity?.legalFormOther ?? "",
    vatId: initialLegalEntity?.vatId ?? "",
    taxNo: initialLegalEntity?.taxNo ?? "",
    businessId: initialLegalEntity?.businessId ?? "",
    registrationNo: initialLegalEntity?.registrationNo ?? "",
    street: initialLegalEntity?.street ?? "",
    zip: initialLegalEntity?.zip ?? "",
    city: initialLegalEntity?.city || initialCity,
  });
  const [bank, setBank] = useState({
    accountHolder: initialBankAccount?.accountHolder ?? "",
    iban: initialBankAccount?.iban ?? "",
    bic: initialBankAccount?.bic ?? "",
    bankName: initialBankAccount?.bankName ?? "",
  });
  const [sequences, setSequences] = useState(() => ({
    ...EMPTY_ONBOARDING_SEQUENCES,
    ...initialSequences,
  }));

  useEffect(() => {
    setSequences({
      ...EMPTY_ONBOARDING_SEQUENCES,
      ...initialSequences,
    });
  }, [
    initialSequences?.offer.prefix,
    initialSequences?.offer.includeYear,
    initialSequences?.order.prefix,
    initialSequences?.order.includeYear,
    initialSequences?.invoice.prefix,
    initialSequences?.invoice.includeYear,
  ]);
  const [mailConnectedEmail, setMailConnectedEmail] = useState<string | null>(
    initialMailConnectedEmail ?? null,
  );
  const [mailConnectOptionId, setMailConnectOptionId] = useState<MailConnectOptionId | null>(
    initialMailConnectOptionId ?? null,
  );
  const [mail, setMail] = useState<OnboardingMailManualForm>({
    enabled: Boolean(initialMailStepEnabled ?? initialMailConnectedEmail),
    connectOptionId: initialMailConnectOptionId ?? "microsoft365_graph",
    provider: "ews",
    displayName: "",
    emailAddress: "",
    ewsUrl: "",
    authMethod: "ntlm",
    imapHost: "",
    imapPort: "993",
    smtpHost: "",
    smtpPort: "465",
    username: "",
    password: "",
  });

  const stepId: StepId = STEP_IDS[stepIndex];

  const applyLegalEntityCountry = (countryCode: string) => {
    setLegalEntity((prev) => ({
      ...prev,
      countryCode,
      legalFormCode: resolveDefaultLegalFormCode(countryCode, legalFormCatalog),
      legalFormOther: "",
      vatId: "",
      taxNo: "",
      businessId: "",
      registrationNo: "",
    }));
  };

  const handleCompanyCountryChange = (countryCode: string) => {
    const defaults = resolveCountryDefaults(countryCode, languages);
    setCompany((prev) => ({
      ...prev,
      countryCode,
      locale: defaults.locale,
      currencyCode: getDefaultCurrencyForCountry(countryCode),
    }));
    applyLegalEntityCountry(countryCode);
  };

  const handleLegalEntityCountryChange = (countryCode: string) => {
    applyLegalEntityCountry(countryCode);
  };

  const runStep = async (): Promise<ActionResult> => {
    switch (stepId) {
      case "company":
        return saveOnboardingCompany(company);
      case "legalEntity":
        return saveOnboardingLegalEntity({
          name: legalEntity.name || company.companyName,
          countryCode: legalEntity.countryCode,
          legalFormCode: legalEntity.legalFormCode,
          legalFormOther: legalEntity.legalFormOther,
          vatId: legalEntity.vatId,
          taxNo: legalEntity.taxNo,
          businessId: legalEntity.businessId,
          registrationNo: legalEntity.registrationNo,
          street: legalEntity.street,
          zip: legalEntity.zip,
          city: legalEntity.city,
        });
      case "bank": {
        const hasAny =
          bank.accountHolder.trim() ||
          bank.iban.trim() ||
          bank.bic.trim() ||
          bank.bankName.trim();
        if (!hasAny) return { ok: true };
        return saveOnboardingBankAccount({
          ...bank,
          currencyCode: company.currencyCode,
        });
      }
      case "sequences":
        return saveOnboardingSequences({ sequences });
      case "limits":
        return saveOnboardingLimits();
      case "mail":
        if (mailConnectedEmail) return { ok: true };
        if (!mail.emailAddress.trim() && !mail.displayName.trim()) return { ok: true };
        return saveOnboardingMailAccount({ ...mail });
    }
  };

  const goNext = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await runStep();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (stepIndex < STEP_IDS.length - 1) {
        goToStep(stepIndex + 1);
      } else {
        const done = await completeOnboarding();
        if (!done.ok) {
          setError(done.error);
          return;
        }
        setFinished(true);
        router.push("/dashboard");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const field = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    options?: { placeholder?: string; type?: string; required?: boolean; min?: number; max?: number },
    fieldKey?: string,
  ) => (
    <div key={fieldKey} className="space-y-1">
      <Label>
        {label}
        {options?.required ? <span className="text-destructive"> *</span> : null}
      </Label>
      <Input
        className="w-full"
        type={options?.type ?? "text"}
        value={value}
        placeholder={options?.placeholder}
        min={options?.min}
        max={options?.max}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );

  const stepValid = (() => {
    switch (stepId) {
      case "company":
        return company.companyName.trim().length > 1;
      case "legalEntity":
        return (legalEntity.name || company.companyName).trim().length > 1;
      case "mail":
        if (mailConnectedEmail) return true;
        if (!mail.emailAddress.trim() && !mail.displayName.trim()) return true;
        return Boolean(mail.displayName.trim() && mail.emailAddress.includes("@"));
      default:
        return true;
    }
  })();

  const legalEntityProfile = getCountryLegalEntityProfile(legalEntity.countryCode);
  const countryLegalForms = legalFormsForCountry(legalFormCatalog, legalEntity.countryCode);

  const offerPrefixGroups = useMemo(() => getSequencePrefixOptionGroups("offer"), []);
  const orderPrefixGroups = useMemo(() => getSequencePrefixOptionGroups("order"), []);
  const invoicePrefixGroups = useMemo(() => getSequencePrefixOptionGroups("invoice"), []);

  const taxFieldValue = (key: LegalEntityTaxFieldKey): string => {
    switch (key) {
      case "vat_id":
        return legalEntity.vatId;
      case "tax_no":
        return legalEntity.taxNo;
      case "business_id":
        return legalEntity.businessId;
      case "registration_no":
        return legalEntity.registrationNo;
    }
  };

  const setTaxFieldValue = (key: LegalEntityTaxFieldKey, value: string) => {
    setLegalEntity((prev) => {
      switch (key) {
        case "vat_id":
          return { ...prev, vatId: value };
        case "tax_no":
          return { ...prev, taxNo: value };
        case "business_id":
          return { ...prev, businessId: value };
        case "registration_no":
          return { ...prev, registrationNo: value };
      }
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-[798px] flex-col gap-2 sm:gap-6 sm:p-6 max-sm:min-h-0 max-sm:flex-1">
      <div className="shrink-0 space-y-3 sm:space-y-4">
        <header className="flex w-full items-center justify-between gap-4">
          <BrandWordmark height={32} priority tone="dark" decorative />
          <OnboardingLocaleSwitcher value={uiLocale} ariaLabel={languageLabel} />
        </header>

        <p className="text-center text-sm text-muted-foreground">
          {t("firstRun.subtitle")}
        </p>
      </div>

      {/* Stepper — 6 gleich breite Spalten, damit nichts am Rand abgeschnitten wird */}
      <nav
        className="relative z-30 w-full shrink-0"
        aria-label={t("firstRun.stepOf", { current: stepIndex + 1, total: STEP_IDS.length })}
      >
        <ol className="grid w-full grid-cols-6 gap-1 sm:gap-2">
          {STEP_IDS.map((id, index) => (
            <li key={id} className="flex min-w-0 flex-col items-center gap-1">
              <span
                className={cn(
                  "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                  index < stepIndex &&
                    "border-[var(--theme-button-primary-bg)] bg-[var(--theme-button-primary-bg)] text-[var(--fg-on-accent)]",
                  index === stepIndex &&
                    "border-2 border-transparent bg-[var(--theme-tint)] font-semibold text-[var(--theme-ink)]",
                  index > stepIndex && "border-border text-muted-foreground",
                )}
              >
                {index < stepIndex ? "✓" : index + 1}
              </span>
              <span
                className={cn(
                  "hidden w-full truncate text-center text-[10px] leading-tight sm:block sm:text-xs",
                  index === stepIndex
                    ? "font-semibold text-[var(--theme-link)]"
                    : "text-muted-foreground",
                )}
                title={t(`firstRun.steps.${id}`)}
              >
                {t(`firstRun.steps.${id}`)}
              </span>
            </li>
          ))}
        </ol>
      </nav>

      <Card className="flex flex-col max-sm:min-h-0 max-sm:flex-1 max-sm:overflow-hidden">
        <CardHeader className="max-sm:shrink-0">
          <CardTitle>{t(`firstRun.steps.${stepId}`)}</CardTitle>
          <CardDescription>{t(`firstRun.descriptions.${stepId}`)}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-3 max-sm:min-h-0 max-sm:flex-1 max-sm:overflow-y-auto">
          {stepId === "company" ? (
            <div className="space-y-3">
              {field(t("firstRun.fields.companyName"), company.companyName, (v) => setCompany({ ...company, companyName: v }), { required: true })}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>{t("firstRun.fields.country")}</Label>
                  <CountryCombobox
                    id="onboarding-company-country"
                    value={company.countryCode}
                    onChange={handleCompanyCountryChange}
                    triggerClassName={formFieldTriggerClassName}
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t("firstRun.fields.currency")}</Label>
                  <CurrencyCombobox
                    id="onboarding-company-currency"
                    value={company.currencyCode}
                    onChange={(v) => setCompany({ ...company, currencyCode: v })}
                    triggerClassName={formFieldTriggerClassName}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {t("firstRun.companyRegionalHint")}
              </p>
            </div>
          ) : null}

          {stepId === "legalEntity" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {field(t("firstRun.fields.legalEntityName"), legalEntity.name || company.companyName, (v) => setLegalEntity({ ...legalEntity, name: v }), { required: true })}
              <div className="space-y-1">
                <Label>{t("firstRun.fields.country")}</Label>
                <CountryCombobox
                  id="onboarding-legal-entity-country"
                  value={legalEntity.countryCode}
                  onChange={handleLegalEntityCountryChange}
                  triggerClassName={formFieldTriggerClassName}
                />
              </div>

              {countryLegalForms.length > 0 ? (
                <div className="space-y-1">
                  <Label>{t("firstRun.fields.legalForm")}</Label>
                  <Select
                    value={
                      legalEntity.legalFormCode &&
                      countryLegalForms.some((f) => f.code === legalEntity.legalFormCode)
                        ? legalEntity.legalFormCode
                        : "__other__"
                    }
                    onValueChange={(v) =>
                      setLegalEntity({
                        ...legalEntity,
                        legalFormCode: v === "__other__" ? "" : (v ?? ""),
                        legalFormOther: v === "__other__" ? legalEntity.legalFormOther : "",
                      })
                    }
                  >
                    <SelectTrigger className={formFieldTriggerClassName}>
                      <SelectValue placeholder={t("company.legalForm.placeholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {countryLegalForms.map((form) => (
                        <SelectItem key={form.code} value={form.code}>
                          {resolveLegalFormLabel(form, locale, t)}
                        </SelectItem>
                      ))}
                      <SelectItem value="__other__">{t("company.legalForm.other")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                field(t("firstRun.fields.legalForm"), legalEntity.legalFormOther, (v) =>
                  setLegalEntity({ ...legalEntity, legalFormCode: "", legalFormOther: v }),
                )
              )}

              {countryLegalForms.length > 0 &&
              (!legalEntity.legalFormCode ||
                !countryLegalForms.some((f) => f.code === legalEntity.legalFormCode)) ? (
                field(
                  t("company.legalForm.otherPlaceholder"),
                  legalEntity.legalFormOther,
                  (v) => setLegalEntity({ ...legalEntity, legalFormCode: "", legalFormOther: v }),
                )
              ) : null}

              {legalEntityProfile.taxFields.map((taxField) =>
                field(
                  t(taxField.labelKey),
                  taxFieldValue(taxField.key),
                  (v) => setTaxFieldValue(taxField.key, v),
                  taxField.placeholderKey
                    ? { placeholder: t(taxField.placeholderKey) }
                    : undefined,
                  taxField.key,
                ),
              )}

              {field(t("firstRun.fields.street"), legalEntity.street, (v) => setLegalEntity({ ...legalEntity, street: v }))}
              <div className="grid grid-cols-[100px_1fr] gap-3">
                {field(
                  t("firstRun.fields.zip"),
                  legalEntity.zip,
                  (v) => setLegalEntity({ ...legalEntity, zip: v }),
                  legalEntityProfile.zipPlaceholder
                    ? { placeholder: legalEntityProfile.zipPlaceholder }
                    : undefined,
                )}
                {field(t("firstRun.fields.city"), legalEntity.city, (v) => setLegalEntity({ ...legalEntity, city: v }))}
              </div>
            </div>
          ) : null}

          {stepId === "bank" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {field(t("firstRun.fields.accountHolder"), bank.accountHolder, (v) => setBank({ ...bank, accountHolder: v }))}
              {field(t("firstRun.fields.bankName"), bank.bankName, (v) => setBank({ ...bank, bankName: v }))}
              {field("IBAN", bank.iban, (v) => setBank({ ...bank, iban: v }), { placeholder: "DE00 0000 0000 0000 0000 00" })}
              {field("BIC", bank.bic, (v) => setBank({ ...bank, bic: v }))}
            </div>
          ) : null}

          {stepId === "sequences" ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <SequencePrefixCombobox
                id="onboarding-offer-prefix"
                label={t("firstRun.fields.offerPrefix")}
                prefix={sequences.offer.prefix}
                includeYear={sequences.offer.includeYear}
                onPrefixChange={(offer) =>
                  setSequences({ ...sequences, offer: { ...sequences.offer, prefix: offer } })
                }
                onIncludeYearChange={(includeYear) =>
                  setSequences({ ...sequences, offer: { ...sequences.offer, includeYear } })
                }
                groups={offerPrefixGroups}
                sampleSequence={{ prefix: DEFAULT_SEQUENCE_PRESETS.offer.format_prefix, padding: DEFAULT_SEQUENCE_PRESETS.offer.padding }}
              />
              <SequencePrefixCombobox
                id="onboarding-order-prefix"
                label={t("firstRun.fields.orderPrefix")}
                prefix={sequences.order.prefix}
                includeYear={sequences.order.includeYear}
                onPrefixChange={(order) =>
                  setSequences({ ...sequences, order: { ...sequences.order, prefix: order } })
                }
                onIncludeYearChange={(includeYear) =>
                  setSequences({ ...sequences, order: { ...sequences.order, includeYear } })
                }
                groups={orderPrefixGroups}
                sampleSequence={{ prefix: DEFAULT_SEQUENCE_PRESETS.order.format_prefix, padding: DEFAULT_SEQUENCE_PRESETS.order.padding }}
              />
              <SequencePrefixCombobox
                id="onboarding-invoice-prefix"
                label={t("firstRun.fields.invoicePrefix")}
                prefix={sequences.invoice.prefix}
                includeYear={sequences.invoice.includeYear}
                onPrefixChange={(invoice) =>
                  setSequences({ ...sequences, invoice: { ...sequences.invoice, prefix: invoice } })
                }
                onIncludeYearChange={(includeYear) =>
                  setSequences({ ...sequences, invoice: { ...sequences.invoice, includeYear } })
                }
                groups={invoicePrefixGroups}
                sampleSequence={{ prefix: DEFAULT_SEQUENCE_PRESETS.invoice.format_prefix, padding: DEFAULT_SEQUENCE_PRESETS.invoice.padding }}
              />
              <p className="col-span-full text-xs text-muted-foreground">{t("firstRun.sequencesHint")}</p>
            </div>
          ) : null}

          {stepId === "limits" ? (
            <p className="text-sm text-muted-foreground">{t("firstRun.limitsHint")}</p>
          ) : null}

          {stepId === "mail" ? (
            <OnboardingMailStep
              companyName={company.companyName}
              value={mail}
              connectedEmail={mailConnectedEmail}
              connectedOptionId={mailConnectOptionId ?? mail.connectOptionId}
              initialOauthError={initialMailOauthError}
              onChange={setMail}
              onConnectedEmailChange={(email, optionId) => {
                setMailConnectedEmail(email);
                if (email) {
                  const resolvedOptionId = optionId ?? mailConnectOptionId ?? mail.connectOptionId;
                  setMailConnectOptionId(resolvedOptionId);
                  setMail((prev) => ({
                    ...prev,
                    enabled: true,
                    connectOptionId: resolvedOptionId,
                  }));
                }
              }}
            />
          ) : null}

          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </CardContent>

        <CardFooter className="flex items-center justify-between max-sm:shrink-0 max-sm:border-t max-sm:bg-card">
          <Button
            variant="ghost"
            size="sm"
            disabled={stepIndex === 0 || busy}
            onClick={() => goToStep(stepIndex - 1)}
          >
            {t("firstRun.back")}
          </Button>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">
              {t("firstRun.stepOf", { current: stepIndex + 1, total: STEP_IDS.length })}
            </span>
            <Button variant="default" size="sm" disabled={busy || !stepValid || finished} onClick={() => void goNext()}>
              {busy
                ? t("firstRun.saving")
                : stepIndex === STEP_IDS.length - 1
                  ? t("firstRun.finish")
                  : t("firstRun.next")}
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
