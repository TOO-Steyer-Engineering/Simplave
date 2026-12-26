import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pickCorrespondentForCurrency } from "../company-bank-correspondent";

it("Snapshot-Regel: EUR trifft, KZT ohne Block ist null", () => {
  const rows = [
    {
      currencyCode: "EUR",
      bankName: "RAIFFEISEN ZENTRALBANK OESTERREICH AG, VIENNA, AUSTRIA",
      swift: "RZBAATWW",
      accountNumber: "000-00.000.000",
    },
  ];
  expect(pickCorrespondentForCurrency(rows, "EUR")?.accountNumber).toBe("000-00.000.000");
  expect(pickCorrespondentForCurrency(rows, "KZT")).toBeNull();
});

describe("buildCompanySnapshotForConsumer source", () => {
  it("enthält documentCurrencyCode und pickCorrespondentForCurrency", () => {
    const snap = readFileSync("src/lib/company/snapshot.ts", "utf8");
    expect(snap).toContain("documentCurrencyCode");
    expect(snap).toContain("pickCorrespondentForCurrency");
  });
});
