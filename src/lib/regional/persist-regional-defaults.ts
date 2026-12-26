import { getDefaultTimezoneForCountry } from "@/lib/i18n/country-defaults";

export function buildOnboardingRegionalSettingsPayload(input: {
  tenantId: string;
  locale: string;
  currencyCode: string;
  countryCode: string;
}): {
  tenant_id: string;
  default_locale: string;
  default_currency: string;
  timezone: string;
} {
  return {
    tenant_id: input.tenantId,
    default_locale: input.locale,
    default_currency: input.currencyCode,
    timezone: getDefaultTimezoneForCountry(input.countryCode),
  };
}

export function buildRegionalCurrencyWrites(currencyCode: string): {
  default_currency: string;
  default_currency_code: string;
} {
  return {
    default_currency: currencyCode,
    default_currency_code: currencyCode,
  };
}
