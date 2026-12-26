import { describe, expect, it } from "vitest";
import {
  normalizePartyCustomFieldsForSave,
  parsePartyCustomFields,
  partyCustomFieldSlug,
  resolvePartyCustomFieldValue,
  resolvePartyTemplateVariable,
} from "@/lib/finance/party-custom-fields";

describe("partyCustomFieldSlug", () => {
  it("slugifies labels for template keys", () => {
    expect(partyCustomFieldSlug("Business ID")).toBe("business_id");
    expect(partyCustomFieldSlug("Leitweg-ID")).toBe("leitweg_id");
  });
});

describe("parsePartyCustomFields", () => {
  it("parses and skips empty rows", () => {
    expect(
      parsePartyCustomFields([
        { id: "a", label: "Business ID", value: "123" },
        { label: "", value: "" },
      ]),
    ).toEqual([{ id: "a", label: "Business ID", value: "123" }]);
  });
});

describe("resolvePartyCustomFieldValue", () => {
  const fields = [{ id: "uuid-1", label: "Business ID", value: "DE-BIZ-99" }];

  it("resolves by slug", () => {
    expect(resolvePartyCustomFieldValue(fields, "business_id")).toBe("DE-BIZ-99");
  });

  it("resolves by id", () => {
    expect(resolvePartyCustomFieldValue(fields, "uuid-1")).toBe("DE-BIZ-99");
  });
});

describe("resolvePartyTemplateVariable", () => {
  it("resolves standard and custom customer keys", () => {
    const ctx = {
      name: "Acme GmbH",
      vatId: "DE123",
      customFields: [{ id: "x", label: "Business ID", value: "B-1" }],
    };
    expect(resolvePartyTemplateVariable("customer", "customer.name", ctx)).toBe("Acme GmbH");
    expect(resolvePartyTemplateVariable("customer", "customer.custom.business_id", ctx)).toBe("B-1");
  });
});

describe("normalizePartyCustomFieldsForSave", () => {
  it("requires label and trims values", () => {
    expect(
      normalizePartyCustomFieldsForSave([
        { id: "1", label: "  Business ID ", value: " 99 " },
        { id: "2", label: "", value: "orphan" },
      ]),
    ).toEqual([{ id: "1", label: "Business ID", value: "99" }]);
  });
});
