export type LegalEntityTaxFieldKey = "vat_id" | "tax_no" | "business_id" | "registration_no";

export type LegalEntityTaxField = {
  key: LegalEntityTaxFieldKey;
  labelKey: string;
  placeholderKey?: string;
};

export type CountryLegalEntityProfile = {
  taxFields: LegalEntityTaxField[];
  /** Standard-Rechtsform aus core.legal_form_catalog (falls vorhanden). */
  defaultLegalFormCode?: string;
  zipPlaceholder?: string;
};

const DE_PROFILE: CountryLegalEntityProfile = {
  taxFields: [
    {
      key: "vat_id",
      labelKey: "firstRun.countryTax.DE.vatId",
      placeholderKey: "firstRun.countryTax.DE.vatIdPlaceholder",
    },
    {
      key: "tax_no",
      labelKey: "firstRun.countryTax.DE.taxNo",
      placeholderKey: "firstRun.countryTax.DE.taxNoPlaceholder",
    },
  ],
  defaultLegalFormCode: "GMBH",
  zipPlaceholder: "10115",
};

const AT_PROFILE: CountryLegalEntityProfile = {
  taxFields: [
    {
      key: "vat_id",
      labelKey: "firstRun.countryTax.AT.vatId",
      placeholderKey: "firstRun.countryTax.AT.vatIdPlaceholder",
    },
    {
      key: "tax_no",
      labelKey: "firstRun.countryTax.AT.taxNo",
      placeholderKey: "firstRun.countryTax.AT.taxNoPlaceholder",
    },
  ],
  defaultLegalFormCode: "GMBH",
  zipPlaceholder: "1010",
};

const CH_PROFILE: CountryLegalEntityProfile = {
  taxFields: [
    {
      key: "vat_id",
      labelKey: "firstRun.countryTax.CH.vatId",
      placeholderKey: "firstRun.countryTax.CH.vatIdPlaceholder",
    },
    {
      key: "registration_no",
      labelKey: "firstRun.countryTax.CH.registrationNo",
      placeholderKey: "firstRun.countryTax.CH.registrationNoPlaceholder",
    },
  ],
  defaultLegalFormCode: "GMBH",
  zipPlaceholder: "8001",
};

const KZ_PROFILE: CountryLegalEntityProfile = {
  taxFields: [
    {
      key: "business_id",
      labelKey: "firstRun.countryTax.KZ.bin",
      placeholderKey: "firstRun.countryTax.KZ.binPlaceholder",
    },
  ],
  defaultLegalFormCode: "TOO",
  zipPlaceholder: "010000",
};

const COUNTRY_PROFILES: Record<string, CountryLegalEntityProfile> = {
  DE: DE_PROFILE,
  AT: AT_PROFILE,
  CH: CH_PROFILE,
  KZ: KZ_PROFILE,
};

export function getCountryLegalEntityProfile(countryCode: string): CountryLegalEntityProfile {
  const cc = countryCode.trim().toUpperCase();
  return COUNTRY_PROFILES[cc] ?? DE_PROFILE;
}

export function resolveCatalogLabel(
  labelI18n: Record<string, string>,
  locale: string,
): string {
  const lang = messageLangFromLocale(locale);
  return labelI18n[lang] ?? labelI18n.en ?? labelI18n.de ?? Object.values(labelI18n)[0] ?? "";
}

export function messageLangFromLocale(locale: string): string {
  const lower = (locale || "").toLowerCase();
  if (lower.startsWith("de")) return "de";
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("fr")) return "fr";
  if (lower.startsWith("es")) return "es";
  if (lower.startsWith("it")) return "it";
  if (lower.startsWith("nl")) return "nl";
  if (lower.startsWith("pl")) return "pl";
  if (lower.startsWith("ru")) return "ru";
  return "en";
}

export type LegalFormCatalogItem = {
  country_code: string;
  code: string;
  label_i18n: Record<string, string>;
};

export function legalFormsForCountry(
  catalog: LegalFormCatalogItem[],
  countryCode: string,
): LegalFormCatalogItem[] {
  const cc = countryCode.trim().toUpperCase();
  return catalog.filter((item) => item.country_code === cc);
}

export function resolveDefaultLegalFormCode(
  countryCode: string,
  catalog: LegalFormCatalogItem[],
): string {
  const profile = getCountryLegalEntityProfile(countryCode);
  const forms = legalFormsForCountry(catalog, countryCode);
  if (
    profile.defaultLegalFormCode &&
    forms.some((f) => f.code === profile.defaultLegalFormCode)
  ) {
    return profile.defaultLegalFormCode;
  }
  return forms[0]?.code ?? "";
}

/** Rechtsform-Label: DB-Katalog → i18n-Fallback (alle 8 UI-Sprachen). */
export function resolveLegalFormLabel(
  form: LegalFormCatalogItem,
  locale: string,
  t: (key: string) => string,
): string {
  const fromCatalog = resolveCatalogLabel(form.label_i18n, locale);
  if (fromCatalog && fromCatalog !== form.code) return fromCatalog;

  const i18nKey = `firstRun.legalForms.${form.country_code}.${form.code}`;
  const fromMessages = t(i18nKey);
  if (fromMessages !== i18nKey) return fromMessages;

  return fromCatalog || form.code;
}
