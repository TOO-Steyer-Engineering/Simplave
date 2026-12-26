import { describe, expect, it } from "vitest";
import { resolveLegalFormFields } from "./legal-entity-form-payload";
import {
  buildPrimaryLegalEntityPersistRow,
  composeRegisteredStreet,
  hqFieldsFromLegalEntityAddress,
  legalEntityRowActions,
  mapHqToLegalEntityAddress,
} from "./primary-legal-entity-identity";

describe("composeRegisteredStreet", () => {
  it("joins street and house number for the legal-entity address_street column", () => {
    expect(composeRegisteredStreet("Microdistrict Musterstraße 1", "33")).toBe("Microdistrict Musterstraße 1 33");
    expect(composeRegisteredStreet("  Hauptstr.  ", "")).toBe("Hauptstr.");
    expect(composeRegisteredStreet("", "")).toBeNull();
  });
});

describe("mapHqToLegalEntityAddress", () => {
  it("copies HQ fields onto the primary legal entity address columns", () => {
    expect(
      mapHqToLegalEntityAddress({
        country_code: "KZ",
        postal_code: "10115",
        city: "Musterstadt",
        street: "Microdistrict Musterstraße 1",
        house_no: "33",
      }),
    ).toEqual({
      address_country: "KZ",
      address_zip: "10115",
      address_city: "Musterstadt",
      address_street: "Microdistrict Musterstraße 1 33",
    });
  });
});

describe("hqFieldsFromLegalEntityAddress", () => {
  it("puts the registered street onto HQ street and leaves house_no empty", () => {
    expect(
      hqFieldsFromLegalEntityAddress({
        country: "KZ",
        address_country: "KZ",
        address_zip: "10115",
        address_city: "Musterstadt",
        address_street: "Microdistrict Musterstraße 1 / 33",
      }),
    ).toEqual({
      country: "KZ",
      postal_code: "10115",
      city: "Musterstadt",
      street: "Microdistrict Musterstraße 1 / 33",
      house_no: "",
    });
  });
});

describe("resolveLegalFormFields", () => {
  it("maps catalog, other, and empty the same way as the legal-entity form", () => {
    expect(resolveLegalFormFields("TOO", "")).toEqual({ legal_form_code: "TOO", legal_form_other: null });
    expect(resolveLegalFormFields("__other__", "TOO")).toEqual({
      legal_form_code: null,
      legal_form_other: "TOO",
    });
    expect(resolveLegalFormFields("", "")).toEqual({ legal_form_code: null, legal_form_other: null });
  });
});

describe("legalEntityRowActions", () => {
  it("locks the primary row to profile-only actions", () => {
    expect(legalEntityRowActions(true)).toEqual(["profile"]);
    expect(legalEntityRowActions(false)).toEqual(["edit", "promote", "delete"]);
  });
});

describe("buildPrimaryLegalEntityPersistRow", () => {
  it("writes name, legal form, tax, and HQ address onto one primary row", () => {
    expect(
      buildPrimaryLegalEntityPersistRow({
        name: "Example Company",
        country: "KZ",
        legal_form_code: "TOO",
        legal_form_other: null,
        vat_id: "",
        tax_no: "123",
        commercial_register: "",
        registration_no: "",
        eori: "",
        business_id: "",
        other_tax_id: "",
        hq: {
          country_code: "KZ",
          postal_code: "10115",
          city: "Musterstadt",
          street: "Microdistrict Musterstraße 1",
          house_no: "33",
        },
      }),
    ).toEqual({
      name: "Example Company",
      country: "KZ",
      legal_form_code: "TOO",
      legal_form_other: null,
      vat_id: null,
      tax_no: "123",
      commercial_register: null,
      registration_no: null,
      eori: null,
      business_id: null,
      other_tax_id: null,
      is_primary: true,
      is_active: true,
      address_country: "KZ",
      address_zip: "10115",
      address_city: "Musterstadt",
      address_street: "Microdistrict Musterstraße 1 33",
    });
  });
});
