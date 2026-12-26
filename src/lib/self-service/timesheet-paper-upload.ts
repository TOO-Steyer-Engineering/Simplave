export const TIMESHEET_PAPER_MAX_BYTES = 10 * 1024 * 1024;

export const TIMESHEET_PAPER_MIME = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

export function validateTimesheetPaperFile(input: {
  mimeType: string;
  byteLength: number;
}): { ok: true } | { ok: false; code: "INVALID_TYPE" | "TOO_LARGE" | "EMPTY" } {
  if (input.byteLength <= 0) return { ok: false, code: "EMPTY" };
  if (input.byteLength > TIMESHEET_PAPER_MAX_BYTES) return { ok: false, code: "TOO_LARGE" };
  if (!(TIMESHEET_PAPER_MIME as readonly string[]).includes(input.mimeType)) {
    return { ok: false, code: "INVALID_TYPE" };
  }
  return { ok: true };
}
