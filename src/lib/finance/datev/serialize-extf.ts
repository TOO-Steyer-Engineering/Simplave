import type { DatevBookingLine, DatevExtfHeader } from "./types";

/** DATEV-Format 700 / category 21 / format version 13 — core Buchungsstapel columns. */
export const DATEV_BUCHUNGSSTAPEL_COLUMNS = [
  "Umsatz (ohne Soll/Haben-Kz)",
  "Soll/Haben-Kennzeichen",
  "WKZ Umsatz",
  "Kurs",
  "Basis-Umsatz",
  "WKZ Basis-Umsatz",
  "Konto",
  "Gegenkonto (ohne BU-Schlüssel)",
  "BU-Schlüssel",
  "Belegdatum",
  "Belegfeld 1",
  "Belegfeld 2",
  "Skonto",
  "Buchungstext",
] as const;

function yyyymmdd(isoDate: string): string {
  return isoDate.replaceAll("-", "");
}

function formatCreatedAt(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const h = String(d.getUTCHours()).padStart(2, "0");
  const min = String(d.getUTCMinutes()).padStart(2, "0");
  const s = String(d.getUTCSeconds()).padStart(2, "0");
  return `${y}${m}${day}${h}${min}${s}000`;
}

function formatAmount(amount: number): string {
  return amount.toFixed(2).replace(".", ",");
}

function belegdatum(isoDate: string): string {
  const [, month, day] = isoDate.split("-");
  return `${day}${month}`;
}

function cell(value: string): string {
  return value.replaceAll(";", ",").replaceAll("\r", " ").replaceAll("\n", " ");
}

export function serializeDatevHeader(header: DatevExtfHeader): string {
  return [
    "EXTF",
    "700",
    "21",
    "Buchungsstapel",
    "13",
    formatCreatedAt(header.createdAt),
    "",
    "RE",
    "EasyERP",
    "",
    header.advisorNo,
    header.clientNo,
    yyyymmdd(header.fiscalYearStart),
    String(header.accountLength),
    yyyymmdd(header.dateFrom),
    yyyymmdd(header.dateTo),
    cell(header.label),
    "",
    "1",
    "0",
    "0",
    "EUR",
  ].join(";");
}

export function serializeDatevBookingLine(line: DatevBookingLine): string {
  return [
    formatAmount(line.amount),
    line.debitCredit,
    line.currency,
    "",
    "",
    "",
    cell(line.account),
    cell(line.contraAccount),
    cell(line.taxKey),
    belegdatum(line.documentDate),
    cell(line.documentField1),
    cell(line.documentField2 ?? ""),
    "",
    cell(line.postingText),
  ].join(";");
}

export function serializeDatevBuchungsstapel(input: {
  header: DatevExtfHeader;
  lines: DatevBookingLine[];
}): string {
  const rows = [
    serializeDatevHeader(input.header),
    DATEV_BUCHUNGSSTAPEL_COLUMNS.join(";"),
    ...input.lines.map(serializeDatevBookingLine),
  ];
  return `${rows.join("\r\n")}\r\n`;
}
