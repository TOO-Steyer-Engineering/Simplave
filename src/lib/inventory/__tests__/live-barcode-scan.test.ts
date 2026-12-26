import { describe, expect, it } from "vitest";
import { pickScannedBarcode } from "../live-barcode-scan";

describe("pickScannedBarcode", () => {
  it("trimmt Scanner-Eingaben", () => {
    expect(pickScannedBarcode(" 4012345678901 ")).toBe("4012345678901");
  });

  it("verwirft leere Werte", () => {
    expect(pickScannedBarcode("")).toBeNull();
    expect(pickScannedBarcode("   ")).toBeNull();
    expect(pickScannedBarcode(null)).toBeNull();
  });
});
