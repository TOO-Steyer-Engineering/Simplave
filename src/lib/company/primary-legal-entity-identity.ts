export type HqAddressFields = {
  country_code?: string | null;
  postal_code?: string | null;
  city?: string | null;
  street?: string | null;
  house_no?: string | null;
};

export type LegalEntityAddressFields = {
  country?: string | null;
  address_country?: string | null;
  address_zip?: string | null;
  address_city?: string | null;
  address_street?: string | null;
};

function emptyToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

/** LE has no house_no column — combine street + house number into address_street. */
export function composeRegisteredStreet(
  street: string | null | undefined,
  houseNo: string | null | undefined,
): string | null {
  const s = street?.trim() ?? "";
  const h = houseNo?.trim() ?? "";
  if (!s && !h) return null;
  if (s && h) return `${s} ${h}`;
  return s || h || null;
}

export function mapHqToLegalEntityAddress(hq: HqAddressFields | null | undefined): {
  address_street: string | null;
  address_zip: string | null;
  address_city: string | null;
  address_country: string | null;
} {
  if (!hq) {
    return {
      address_street: null,
      address_zip: null,
      address_city: null,
      address_country: null,
    };
  }
  return {
    address_street: composeRegisteredStreet(hq.street, hq.house_no),
    address_zip: emptyToNull(hq.postal_code),
    address_city: emptyToNull(hq.city),
    address_country: emptyToNull(hq.country_code),
  };
}

/** Promote: copy LE registered address onto HQ. Street already includes house number. */
export function hqFieldsFromLegalEntityAddress(entity: LegalEntityAddressFields): {
  country: string;
  postal_code: string;
  city: string;
  street: string;
  house_no: string;
} {
  const country = emptyToNull(entity.address_country) ?? emptyToNull(entity.country) ?? "DE";
  return {
    country,
    postal_code: emptyToNull(entity.address_zip) ?? "",
    city: emptyToNull(entity.address_city) ?? "",
    street: emptyToNull(entity.address_street) ?? "",
    house_no: "",
  };
}

export type LegalEntityRowActionId = "profile" | "edit" | "promote" | "delete";

export function legalEntityRowActions(isPrimary: boolean): LegalEntityRowActionId[] {
  if (isPrimary) return ["profile"];
  return ["edit", "promote", "delete"];
}

export type PrimaryLegalEntityPersistInput = {
  name: string;
  country: string;
  legal_form_code: string | null;
  legal_form_other: string | null;
  vat_id: string | null | undefined;
  tax_no: string | null | undefined;
  commercial_register: string | null | undefined;
  registration_no: string | null | undefined;
  eori: string | null | undefined;
  business_id: string | null | undefined;
  other_tax_id: string | null | undefined;
  hq: HqAddressFields | null;
};

export function buildPrimaryLegalEntityPersistRow(input: PrimaryLegalEntityPersistInput) {
  return {
    name: input.name.trim(),
    country: input.country.trim() || "DE",
    legal_form_code: input.legal_form_code,
    legal_form_other: input.legal_form_other,
    vat_id: emptyToNull(input.vat_id),
    tax_no: emptyToNull(input.tax_no),
    commercial_register: emptyToNull(input.commercial_register),
    registration_no: emptyToNull(input.registration_no),
    eori: emptyToNull(input.eori),
    business_id: emptyToNull(input.business_id),
    other_tax_id: emptyToNull(input.other_tax_id),
    is_primary: true,
    is_active: true,
    ...mapHqToLegalEntityAddress(input.hq),
  };
}
