import { describe, expect, it } from "vitest";
import { buildLegalEntityFormPayload } from "./legal-entity-form-payload";

function form(fields: Record<string, string | boolean>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value === "boolean") {
      if (value) fd.set(key, "on");
      continue;
    }
    fd.set(key, value);
  }
  return fd;
}

describe("buildLegalEntityFormPayload", () => {
  it("keeps _id out of the update payload (PostgREST has no _id column)", () => {
    const { editId, payload } = buildLegalEntityFormPayload(
      form({
        _id: "le-1",
        name: "Example Company",
        country: "KZ",
        legal_form_code: "TOO",
        legal_form_other: "",
        is_active: true,
      }),
    );

    expect(editId).toBe("le-1");
    expect(payload).not.toHaveProperty("_id");
    expect(payload.name).toBe("Example Company");
    expect(payload.country).toBe("KZ");
    expect(payload.legal_form_code).toBe("TOO");
    expect(payload.legal_form_other).toBeNull();
    expect(payload.is_active).toBe(true);
  });

  it("maps create forms without an edit id and treats empty strings as null", () => {
    const { editId, payload } = buildLegalEntityFormPayload(
      form({
        name: "Neu GmbH",
        country: "DE",
        legal_form_code: "GmbH",
        legal_form_other: "",
        tax_no: "",
        vat_id: "",
      }),
    );

    expect(editId).toBeNull();
    expect(payload).not.toHaveProperty("_id");
    expect(payload.tax_no).toBeNull();
    expect(payload.vat_id).toBeNull();
    expect(payload.is_active).toBe(false);
  });

  it("stores free-text legal form and ignores legacy bank fields", () => {
    const { payload } = buildLegalEntityFormPayload(
      form({
        _id: "le-2",
        name: "Custom",
        country: "KZ",
        legal_form_code: "__other__",
        legal_form_other: "TOO",
        bank_iban: "DE00",
        bank_bic: "XXXX",
        bank_name: "Bank",
        is_active: true,
      }),
    );

    expect(payload.legal_form_code).toBeNull();
    expect(payload.legal_form_other).toBe("TOO");
    expect(payload).not.toHaveProperty("bank_iban");
    expect(payload).not.toHaveProperty("bank_bic");
    expect(payload).not.toHaveProperty("bank_name");
  });
});
