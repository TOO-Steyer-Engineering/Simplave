import { describe, expect, it } from "vitest";
import {
  TIMESHEET_PAPER_MAX_BYTES,
  validateTimesheetPaperFile,
} from "@/lib/self-service/timesheet-paper-upload";

describe("validateTimesheetPaperFile", () => {
  it("lehnt leere Datei ab", () => {
    expect(validateTimesheetPaperFile({ mimeType: "application/pdf", byteLength: 0 })).toEqual({
      ok: false,
      code: "EMPTY",
    });
  });

  it("lehnt falschen Typ ab", () => {
    expect(validateTimesheetPaperFile({ mimeType: "text/plain", byteLength: 10 })).toEqual({
      ok: false,
      code: "INVALID_TYPE",
    });
  });

  it("lehnt zu große Datei ab", () => {
    expect(
      validateTimesheetPaperFile({
        mimeType: "application/pdf",
        byteLength: TIMESHEET_PAPER_MAX_BYTES + 1,
      }),
    ).toEqual({ ok: false, code: "TOO_LARGE" });
  });

  it("akzeptiert PDF", () => {
    expect(validateTimesheetPaperFile({ mimeType: "application/pdf", byteLength: 100 })).toEqual({
      ok: true,
    });
  });
});
