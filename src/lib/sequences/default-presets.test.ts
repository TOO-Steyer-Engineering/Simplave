import { describe, expect, it } from "vitest";
import { FINANCE_SEQUENCE_TYPES } from "./constants";
import { DEFAULT_SEQUENCE_PRESETS, getDefaultSequencePreset } from "./default-presets";

describe("DEFAULT_SEQUENCE_PRESETS", () => {
  it("covers all finance sequence types", () => {
    for (const type of FINANCE_SEQUENCE_TYPES) {
      expect(getDefaultSequencePreset(type)).toBeTruthy();
    }
  });

  it("uses party prefixes C-/V-/K-", () => {
    expect(DEFAULT_SEQUENCE_PRESETS.customer.format_prefix).toBe("C-");
    expect(DEFAULT_SEQUENCE_PRESETS.vendor.format_prefix).toBe("V-");
    expect(DEFAULT_SEQUENCE_PRESETS.contact.format_prefix).toBe("K-");
  });

  it("uses yearly reset for invoice documents", () => {
    expect(DEFAULT_SEQUENCE_PRESETS.invoice.reset_policy).toBe("yearly");
    expect(DEFAULT_SEQUENCE_PRESETS.invoice.format_prefix).toBe("INV-");
  });
});
