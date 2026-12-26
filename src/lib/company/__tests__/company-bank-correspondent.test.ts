import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  parseCorrespondentInputs,
  pickCorrespondentForCurrency,
  pickCorrespondentForPreview,
} from "../company-bank-correspondent";

describe("parseCorrespondentInputs", () => {
  it("nimmt das Kaspi-EUR-Beispiel ohne IBAN-Check", () => {
    const res = parseCorrespondentInputs([
      {
        currency_code: "eur",
        bank_name: "RAIFFEISEN ZENTRALBANK OESTERREICH AG, VIENNA, AUSTRIA",
        swift: "RZBAATWW",
        account_number: "000-00.000.000",
      },
    ]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.rows[0]?.currency_code).toBe("EUR");
    expect(res.rows[0]?.account_number).toBe("000-00.000.000");
    expect(res.rows[0]?.swift).toBe("RZBAATWW");
  });

  it("lehnt doppeltes EUR ab und erlaubt USD daneben", () => {
    expect(
      parseCorrespondentInputs([
        { currency_code: "EUR", bank_name: "A", swift: "RZBAATWW", account_number: "1" },
        { currency_code: "EUR", bank_name: "B", swift: "RZBAATWW", account_number: "2" },
      ]).ok,
    ).toBe(false);
    const usd = parseCorrespondentInputs([
      { currency_code: "EUR", bank_name: "A", swift: "RZBAATWW", account_number: "1" },
      { currency_code: "USD", bank_name: "B", swift: "COBADEFF", account_number: "2" },
    ]);
    expect(usd.ok).toBe(true);
  });

  it("lehnt leere Kontonummer und leeren SWIFT ab", () => {
    expect(
      parseCorrespondentInputs([
        { currency_code: "EUR", bank_name: "A", swift: "RZBAATWW", account_number: "  " },
      ]).ok,
    ).toBe(false);
    expect(
      parseCorrespondentInputs([
        { currency_code: "EUR", bank_name: "A", swift: "", account_number: "000-00.000.000" },
      ]).ok,
    ).toBe(false);
  });

  it("lehnt ungültigen ISO-Währungscode ab", () => {
    const res = parseCorrespondentInputs([
      { currency_code: "EU", bank_name: "A", swift: "RZBAATWW", account_number: "1" },
    ]);
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toBe("invalid_correspondent_currency");
  });
});

it("saveCompanyBankAccount persistiert correspondents", () => {
  const src = readFileSync(join(process.cwd(), "src/app/(main)/company/banking/actions.ts"), "utf8");
  expect(src).toContain("correspondents");
  expect(src).toContain("replaceCorrespondentsForAccount");
  expect(src).toContain("parseCorrespondentInputs");
});

describe("pickCorrespondentForCurrency", () => {
  const eur = {
    currencyCode: "EUR",
    bankName: "Raiffeisen",
    swift: "RZBAATWW",
    accountNumber: "000-00.000.000",
  };
  it("trifft EUR und liefert sonst null", () => {
    expect(pickCorrespondentForCurrency([eur], "EUR")).toEqual(eur);
    expect(pickCorrespondentForCurrency([eur], "KZT")).toBeNull();
    expect(pickCorrespondentForCurrency([eur], null)).toBeNull();
  });

  it("nimmt für die Vorschau das einzige Korrespondenzkonto, auch bei anderer Belegwährung", () => {
    expect(pickCorrespondentForPreview([eur], "KZT")).toEqual(eur);
    expect(pickCorrespondentForPreview([eur], "EUR")?.accountNumber).toBe("000-00.000.000");
  });
});
