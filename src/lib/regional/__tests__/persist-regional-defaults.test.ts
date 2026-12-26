import { describe, expect, it } from "vitest";

import {
  buildOnboardingRegionalSettingsPayload,
  buildRegionalCurrencyWrites,
} from "@/lib/regional/persist-regional-defaults";

describe("persist-regional-defaults", () => {
  it("builds onboarding settings with currency and Kazakhstan timezone", () => {
    const payload = buildOnboardingRegionalSettingsPayload({
      tenantId: "tenant-1",
      locale: "ru-RU",
      currencyCode: "KZT",
      countryCode: "KZ",
    });
    expect(payload).toEqual({
      tenant_id: "tenant-1",
      default_locale: "ru-RU",
      default_currency: "KZT",
      timezone: "Asia/Almaty",
    });
  });

  it("writes the same currency to both tenant columns", () => {
    expect(buildRegionalCurrencyWrites("KZT")).toEqual({
      default_currency: "KZT",
      default_currency_code: "KZT",
    });
  });
});
