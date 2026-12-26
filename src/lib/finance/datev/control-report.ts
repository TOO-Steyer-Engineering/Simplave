import type { DatevBookingLine, DatevExportError } from "./types";

function cell(value: string): string {
  return value.replaceAll(";", ",").replaceAll("\r", " ").replaceAll("\n", " ");
}

export function buildDatevControlReport(input: {
  period: string;
  skr: string;
  lines: DatevBookingLine[];
  errors: DatevExportError[];
}): string {
  const debit = input.lines.filter((l) => l.debitCredit === "S").reduce((s, l) => s + l.amount, 0);
  const credit = input.lines.filter((l) => l.debitCredit === "H").reduce((s, l) => s + l.amount, 0);
  const errorCount = input.errors.filter((e) => e.severity === "ERROR").length;
  const warningCount = input.errors.filter((e) => e.severity === "WARNING").length;
  const rows = [
    "key;value",
    `period;${input.period}`,
    `skr;${input.skr}`,
    `lines_total;${input.lines.length}`,
    `debit_EUR;${debit.toFixed(2)}`,
    `credit_EUR;${credit.toFixed(2)}`,
    `errors;${errorCount}`,
    `warnings;${warningCount}`,
    ...input.errors.map(
      (e) =>
        `error;${cell(e.code)};${cell(e.documentKind)};${cell(e.documentId)};${cell(e.message)}`,
    ),
  ];
  return `${rows.join("\n")}\n`;
}
