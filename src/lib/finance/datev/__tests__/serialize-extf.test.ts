import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { encodeWindows1252 } from "@/lib/finance/datev/encode-cp1252";
import {
  DATEV_BUCHUNGSSTAPEL_COLUMNS,
  serializeDatevBuchungsstapel,
} from "@/lib/finance/datev/serialize-extf";
import type { DatevBookingLine, DatevExtfHeader } from "@/lib/finance/datev/types";

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "../__fixtures__");

const header: DatevExtfHeader = {
  createdAt: new Date("2026-09-07T10:00:00.000Z"),
  advisorNo: "10000",
  clientNo: "1",
  fiscalYearStart: "2026-01-01",
  accountLength: 4,
  dateFrom: "2026-09-01",
  dateTo: "2026-09-30",
  label: "September",
};

const invoiceLine: DatevBookingLine = {
  amount: 1000,
  debitCredit: "S",
  currency: "EUR",
  account: "10042",
  contraAccount: "8400",
  taxKey: "3",
  documentDate: "2026-09-15",
  documentField1: "RE-2026-001",
  postingText: "Rechnung ACME",
};

describe("serializeDatevBuchungsstapel", () => {
  it("writes EXTF category 21 Buchungsstapel header with advisor and client", () => {
    const text = serializeDatevBuchungsstapel({ header, lines: [invoiceLine] });
    const first = text.split("\r\n")[0];
    expect(first.startsWith("EXTF;700;21;Buchungsstapel;13;")).toBe(true);
    expect(first).toContain(";10000;1;20260101;4;20260901;20260930;");
  });

  it("uses official German column names on the second line", () => {
    const text = serializeDatevBuchungsstapel({ header, lines: [] });
    const second = text.split("\r\n")[1];
    expect(second).toBe(DATEV_BUCHUNGSSTAPEL_COLUMNS.join(";"));
    expect(second).toContain("Soll/Haben-Kennzeichen");
    expect(second).toContain("Gegenkonto (ohne BU-Schlüssel)");
  });

  it("serializes a net booking line with German decimal, DDMM date, and tax key", () => {
    const text = serializeDatevBuchungsstapel({ header, lines: [invoiceLine] });
    const data = text.split("\r\n")[2];
    expect(data.startsWith("1000,00;S;EUR;;;;")).toBe(true);
    expect(data).toContain(";10042;8400;3;1509;RE-2026-001;");
    expect(data.endsWith(";Rechnung ACME")).toBe(true);
  });

  it("matches the frozen gold file for a 19% invoice line", () => {
    const text = serializeDatevBuchungsstapel({ header, lines: [invoiceLine] });
    const gold = readFileSync(join(fixturesDir, "invoice-19.extf"), "utf8");
    expect(text).toBe(gold);
  });
});

describe("encodeWindows1252", () => {
  it("encodes German umlauts as CP1252 bytes", () => {
    const bytes = encodeWindows1252("ÄÖÜäöüß");
    expect([...bytes]).toEqual([0xc4, 0xd6, 0xdc, 0xe4, 0xf6, 0xfc, 0xdf]);
  });
});
