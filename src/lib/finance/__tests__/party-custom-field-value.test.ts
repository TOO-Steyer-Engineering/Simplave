/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import {
  parseFinancePlusCustomFieldValue,
  serializeFinancePlusCustomFieldValue,
} from "../party-custom-field-value";

describe("parseFinancePlusCustomFieldValue", () => {
  it("reads jsonb string / number / boolean / text wrapper", () => {
    expect(parseFinancePlusCustomFieldValue("hello")).toBe("hello");
    expect(parseFinancePlusCustomFieldValue(42)).toBe("42");
    expect(parseFinancePlusCustomFieldValue(true)).toBe("true");
    expect(parseFinancePlusCustomFieldValue({ text: "wrapped" })).toBe("wrapped");
    expect(parseFinancePlusCustomFieldValue(null)).toBe("");
  });
});

describe("serializeFinancePlusCustomFieldValue", () => {
  it("passes through draft string for jsonb write", () => {
    expect(serializeFinancePlusCustomFieldValue("x")).toBe("x");
  });
});
