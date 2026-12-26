import { buildDatevControlReport } from "./control-report";
import { serializeDatevBuchungsstapel } from "./serialize-extf";
import type { DatevBookingLine, DatevExportError, DatevExtfHeader } from "./types";
import type { DatevMappingIssue } from "./validate-mapping";

export function mappingIssuesToErrors(issues: DatevMappingIssue[]): DatevExportError[] {
  return issues.map((issue) => ({
    severity: "ERROR" as const,
    code: issue.code,
    documentKind: "sales_invoice",
    documentId: "",
    message: issue.message,
  }));
}

export function prepareDatevExportFiles(input: {
  mappingIssues: DatevMappingIssue[];
  lines: DatevBookingLine[];
  documentErrors: DatevExportError[];
  header: DatevExtfHeader;
  period: string;
  skr: string;
}): {
  status: "GENERATED" | "FAILED";
  extf: string | null;
  control: string;
  errors: DatevExportError[];
} {
  const mappingErrors = mappingIssuesToErrors(input.mappingIssues);
  const errors = [...mappingErrors, ...input.documentErrors];
  const hasErrors = errors.some((e) => e.severity === "ERROR");
  const lines = mappingErrors.length > 0 ? [] : input.lines;
  const control = buildDatevControlReport({
    period: input.period,
    skr: input.skr,
    lines,
    errors,
  });
  if (hasErrors) {
    return { status: "FAILED", extf: null, control, errors };
  }
  return {
    status: "GENERATED",
    extf: serializeDatevBuchungsstapel({ header: input.header, lines }),
    control,
    errors,
  };
}
