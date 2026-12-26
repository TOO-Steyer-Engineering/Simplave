import { describe, expect, it } from "vitest";
import type { CompanyBankAccount } from "../company-bank-account-types";
import { previewEffectiveBankCard } from "../preview-effective-bank-card";

function account(partial: Partial<CompanyBankAccount>): CompanyBankAccount {
  return {
    id: "bank-2",
    tenantId: "t1",
    legalEntityId: null,
    locationId: null,
    code: null,
    accountLabel: "EUR Geschäftskonto",
    accountHolder: "Example Company",
    bankName: "Commerzbank",
    iban: "DE89370400440532013000",
    bic: "COBADEFFXXX",
    currencyCode: "EUR",
    countryCode: "DE",
    accountPurpose: null,
    isActive: true,
    isPrimaryCompany: false,
    isPrimaryLegalEntity: false,
    isPrimaryLocation: false,
    sortOrder: 2,
    notes: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    scope: "company",
    ...partial,
  };
}

describe("previewEffectiveBankCard", () => {
  it("maps the selected account so the card can update before refresh", () => {
    const card = previewEffectiveBankCard(account({}));
    expect(card.accountLabel).toBe("EUR Geschäftskonto");
    expect(card.iban).toBe("DE89370400440532013000");
    expect(card.bankName).toBe("Commerzbank");
    expect(card.selectionSourceLevel).toBe("explicit");
  });
});
