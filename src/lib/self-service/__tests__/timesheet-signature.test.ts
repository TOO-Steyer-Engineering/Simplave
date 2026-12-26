import { describe, expect, it } from "vitest";
import { isBlankSignaturePng } from "@/lib/self-service/timesheet-signature";

describe("isBlankSignaturePng", () => {
  it("lehnt Mini-Payloads ab", () => {
    expect(isBlankSignaturePng(new Uint8Array([1, 2, 3]))).toBe(true);
  });

  it("akzeptiert größere PNG-Bytes", () => {
    expect(isBlankSignaturePng(new Uint8Array(800).fill(1))).toBe(false);
  });
});
