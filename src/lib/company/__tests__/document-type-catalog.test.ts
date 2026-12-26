import { describe, expect, it } from "vitest";
import { STANDARD_DOCUMENT_TYPE_CODES, STANDARD_DOCUMENT_TYPE_SEED } from "@/lib/company/document-type-catalog";

describe("hr_timesheet document type", () => {
  it("ist im Katalog", () => {
    expect(STANDARD_DOCUMENT_TYPE_CODES).toContain("hr_timesheet");
    expect(STANDARD_DOCUMENT_TYPE_SEED.some((s) => s.code === "hr_timesheet")).toBe(true);
  });
});
