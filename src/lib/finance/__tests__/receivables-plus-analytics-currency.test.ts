import { describe, expect, it } from "vitest";
import {
  formatPlusOpenAmountsByCurrencyLine,
  sumOpenAmountsByCurrency,
} from "../receivables-plus-analytics";

describe("receivables-plus-analytics currency display (A4b)", () => {
  it("sumOpenAmountsByCurrency splittet nach ISO-Code", () => {
    const m = sumOpenAmountsByCurrency([
      { open_amount_cents: 100, currency_code: "eur" },
      { open_amount_cents: 50, currency_code: "USD" },
      { open_amount_cents: 25, currency_code: "EUR" },
    ]);
    expect(m.get("EUR")).toBe(125);
    expect(m.get("USD")).toBe(50);
  });

  it("formatPlusOpenAmountsByCurrencyLine joined sortiert und ohne FX", () => {
    const line = formatPlusOpenAmountsByCurrencyLine(
      new Map([
        ["USD", 200],
        ["EUR", 100],
      ]),
      (c, code) => `${c / 100}:${code}`
    );
    expect(line).toBe("1:EUR · 2:USD");
  });

  it("leere oder Null-Summen werden als Gedankenstrich dargestellt", () => {
    expect(formatPlusOpenAmountsByCurrencyLine(new Map(), () => "")).toBe("–");
    expect(
      formatPlusOpenAmountsByCurrencyLine(new Map([["EUR", 0]]), (c, code) => `${c}:${code}`)
    ).toBe("–");
  });
});
