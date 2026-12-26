import { describe, expect, it } from "vitest";
import {
  aggregatePlanBudgetLinesByPeriodAndLegalEntity,
} from "../plan-budget-lines-service";
import {
  normalizeCurrencyCode,
  normalizePeriodStartFromYearMonth,
  parseMajorAmountToMinor,
  parsePlanExpenseMajorToMinor,
  validatePlanBudgetLineInput,
} from "../plan-budget-lines-validation";

describe("normalizePeriodStartFromYearMonth", () => {
  it("akzeptiert YYYY-MM und liefert ersten Tag des Monats", () => {
    expect(normalizePeriodStartFromYearMonth("2026-03")).toBe("2026-03-01");
  });
  it("lehnt ungültige Monate ab", () => {
    expect(normalizePeriodStartFromYearMonth("2026-13")).toBeNull();
    expect(normalizePeriodStartFromYearMonth("abc")).toBeNull();
  });
});

describe("normalizeCurrencyCode", () => {
  it("normalisiert ISO 4217 auf Großbuchstaben", () => {
    expect(normalizeCurrencyCode("eur")).toBe("EUR");
  });
  it("lehnt falsche Länge ab", () => {
    expect(normalizeCurrencyCode("EU")).toBeNull();
  });
});

describe("parseMajorAmountToMinor", () => {
  it("wandelt Major in Minor mit zwei Dezimalstellen", () => {
    expect(parseMajorAmountToMinor("10.50", 2)).toBe(BigInt(1050));
    expect(parseMajorAmountToMinor("-1", 2)).toBe(BigInt(-100));
    expect(parseMajorAmountToMinor("5000,00", 2)).toBe(BigInt(500000));
    expect(parseMajorAmountToMinor("1.234,56", 2)).toBe(BigInt(123456));
  });
});

describe("parsePlanExpenseMajorToMinor", () => {
  it("speichert positive Eingabe als negativ", () => {
    expect(parsePlanExpenseMajorToMinor("50.00", 2)).toBe(BigInt(-5000));
    expect(parsePlanExpenseMajorToMinor("50,00", 2)).toBe(BigInt(-5000));
  });

  it("ignoriert Minus in der Eingabe", () => {
    expect(parsePlanExpenseMajorToMinor("-50.00", 2)).toBe(BigInt(-5000));
  });
});

describe("validatePlanBudgetLineInput", () => {
  it("liefert validierte Werte bei gültiger Planumsatz-Eingabe", () => {
    const r = validatePlanBudgetLineInput({
      periodYearMonth: "2026-01",
      legalEntityId: "550e8400-e29b-41d4-a716-446655440000",
      projectId: null,
      costCenterId: null,
      amountRevenueMajorStr: "100.00",
      amountExpenseMajorStr: "",
      currencyCode: "EUR",
      notes: null,
      currencyFractionDigits: 2,
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.planAmountMinor).toBe(BigInt(10000));
      expect(r.value.periodStart).toBe("2026-01-01");
    }
  });

  it("speichert Planausgabe als negativen Betrag", () => {
    const r = validatePlanBudgetLineInput({
      periodYearMonth: "2026-01",
      legalEntityId: "550e8400-e29b-41d4-a716-446655440000",
      projectId: null,
      costCenterId: null,
      amountRevenueMajorStr: "",
      amountExpenseMajorStr: "50,00",
      currencyCode: "EUR",
      notes: null,
      currencyFractionDigits: 2,
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.planAmountMinor).toBe(BigInt(-5000));
    }
  });

  it("lehnt beide Beträge ab", () => {
    const r = validatePlanBudgetLineInput({
      periodYearMonth: "2026-01",
      legalEntityId: "550e8400-e29b-41d4-a716-446655440000",
      projectId: null,
      costCenterId: null,
      amountRevenueMajorStr: "10",
      amountExpenseMajorStr: "5",
      currencyCode: "EUR",
      notes: null,
      currencyFractionDigits: 2,
    });
    expect(r.ok).toBe(false);
  });
});

describe("aggregatePlanBudgetLinesByPeriodAndLegalEntity", () => {
  it("summiert nach Periode, Rechtsträger und Währung", () => {
    const out = aggregatePlanBudgetLinesByPeriodAndLegalEntity([
      {
        period_start: "2026-01-01",
        legal_entity_id: "a",
        plan_amount_minor: 100,
        currency_code: "EUR",
      },
      {
        period_start: "2026-01-01",
        legal_entity_id: "a",
        plan_amount_minor: 50,
        currency_code: "EUR",
      },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].sum_minor).toBe(BigInt(150));
  });
});
