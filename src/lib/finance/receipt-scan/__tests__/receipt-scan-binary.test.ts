import { describe, expect, it } from "vitest";
import { mapExecFileError, ReceiptScanBinaryError } from "../receipt-scan-binary";

describe("mapExecFileError", () => {
  it("mappt ENOENT auf ocr_unavailable", () => {
    const err = Object.assign(new Error("not found"), { code: "ENOENT" });
    const mapped = mapExecFileError(err, "ocr_failed");
    expect(mapped).toBeInstanceOf(ReceiptScanBinaryError);
    expect(mapped.code).toBe("ocr_unavailable");
  });

  it("mappt Timeout und andere Fehler auf den Fail-Code", () => {
    const timeout = Object.assign(new Error("killed"), { killed: true });
    expect(mapExecFileError(timeout, "ocr_failed").code).toBe("ocr_failed");
    expect(mapExecFileError(new Error("boom"), "pdf_render_failed").code).toBe("pdf_render_failed");
  });
});
