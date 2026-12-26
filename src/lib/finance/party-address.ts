export type PartyEntityType = "customer" | "vendor";

export const PARTY_ADDRESS_TYPES = ["main", "billing", "shipping"] as const;
export type PartyAddressType = (typeof PARTY_ADDRESS_TYPES)[number];

export const PARTY_ADDRESS_ENTRY_TYPES = [...PARTY_ADDRESS_TYPES, "other"] as const;
export type PartyAddressEntryType = (typeof PARTY_ADDRESS_ENTRY_TYPES)[number];

export const MAX_PARTY_ADDRESSES = 5;

export type PartyAddressInput = {
  type?: PartyAddressEntryType;
  street: string;
  street2?: string | null;
  postal_code: string;
  city: string;
  region?: string | null;
  country_code: string;
  attention?: string | null;
  company_name?: string | null;
};

export type PartyAddressForm = {
  /** Anzeigename für type „other“ (persistiert als `company_name`). */
  label: string;
  street: string;
  street2: string;
  postal_code: string;
  city: string;
  region: string;
  country_code: string;
  attention: string;
};

export type PartyAddressesForm = Record<PartyAddressType, PartyAddressForm>;

export type PartyAddressEntry = {
  key: string;
  type: PartyAddressEntryType;
  form: PartyAddressForm;
};

export type PartyAddressesListForm = PartyAddressEntry[];

export const emptyPartyAddressForm = (): PartyAddressForm => ({
  label: "",
  street: "",
  street2: "",
  postal_code: "",
  city: "",
  region: "",
  country_code: "DE",
  attention: "",
});

export const emptyPartyAddressesForm = (): PartyAddressesForm => ({
  main: emptyPartyAddressForm(),
  billing: emptyPartyAddressForm(),
  shipping: emptyPartyAddressForm(),
});

export const defaultPartyAddressesListForm = (): PartyAddressesListForm => [
  { key: "main", type: "main", form: emptyPartyAddressForm() },
];

export function partyAddressFormIsEmpty(form: PartyAddressForm): boolean {
  return (
    !form.street.trim() &&
    !form.street2.trim() &&
    !form.postal_code.trim() &&
    !form.city.trim() &&
    !form.region.trim() &&
    !form.attention.trim()
  );
}

export function partyAddressFormToInput(form: PartyAddressForm): PartyAddressInput | null {
  const street = form.street.trim();
  const postal_code = form.postal_code.trim();
  const city = form.city.trim();
  const country_code = form.country_code.trim();

  if (partyAddressFormIsEmpty(form)) return null;
  if (!street || !postal_code || !city || !country_code) {
    throw new Error("ADDRESS_INCOMPLETE");
  }

  return {
    street,
    street2: form.street2.trim() || null,
    postal_code,
    city,
    region: form.region.trim() || null,
    country_code,
    attention: form.attention.trim() || null,
    company_name: form.label.trim() || null,
  };
}

/**
 * Converts all three typed address forms into a list of inputs. Empty forms are
 * skipped; partially filled forms throw ADDRESS_INCOMPLETE.
 */
export function partyAddressesFormToInputs(forms: PartyAddressesForm): PartyAddressInput[] {
  const result: PartyAddressInput[] = [];
  for (const type of PARTY_ADDRESS_TYPES) {
    const input = partyAddressFormToInput(forms[type]);
    if (input) result.push({ ...input, type });
  }
  return result;
}

export function partyAddressListFormToInputs(entries: PartyAddressesListForm): PartyAddressInput[] {
  const result: PartyAddressInput[] = [];
  for (const entry of entries) {
    const input = partyAddressFormToInput(entry.form);
    if (input) result.push({ ...input, type: entry.type });
  }
  return result;
}

export function partyAddressRowToForm(row: {
  street: string;
  street2?: string | null;
  postal_code: string;
  city: string;
  region?: string | null;
  country_code: string;
  attention?: string | null;
  company_name?: string | null;
}): PartyAddressForm {
  return {
    label: row.company_name?.trim() ?? "",
    street: row.street,
    street2: row.street2 ?? "",
    postal_code: row.postal_code,
    city: row.city,
    region: row.region ?? "",
    country_code: row.country_code,
    attention: row.attention ?? "",
  };
}

export function partyAddressRowsToForms(
  rows: Array<{
    type: PartyAddressType | string;
    street: string;
    street2?: string | null;
    postal_code: string;
    city: string;
    region?: string | null;
    country_code: string;
    attention?: string | null;
  }>,
): PartyAddressesForm {
  const forms = emptyPartyAddressesForm();
  for (const row of rows) {
    if ((PARTY_ADDRESS_TYPES as readonly string[]).includes(row.type)) {
      forms[row.type as PartyAddressType] = partyAddressRowToForm(row);
    }
  }
  return forms;
}

const PARTY_ADDRESS_DISPLAY_ORDER: PartyAddressEntryType[] = [
  "main",
  "billing",
  "shipping",
  "other",
];

export function partyAddressRowsToListForm(
  rows: Array<{
    id?: string;
    type: PartyAddressEntryType | string;
    street: string;
    street2?: string | null;
    postal_code: string;
    city: string;
    region?: string | null;
    country_code: string;
    attention?: string | null;
    company_name?: string | null;
  }>,
): PartyAddressesListForm {
  if (rows.length === 0) return defaultPartyAddressesListForm();

  const sorted = [...rows].sort((a, b) => {
    const ai = PARTY_ADDRESS_DISPLAY_ORDER.indexOf(a.type as PartyAddressEntryType);
    const bi = PARTY_ADDRESS_DISPLAY_ORDER.indexOf(b.type as PartyAddressEntryType);
    return (ai === -1 ? PARTY_ADDRESS_DISPLAY_ORDER.length : ai) - (bi === -1 ? PARTY_ADDRESS_DISPLAY_ORDER.length : bi);
  });

  return sorted.map((row) => {
    const type = (PARTY_ADDRESS_ENTRY_TYPES as readonly string[]).includes(row.type)
      ? (row.type as PartyAddressEntryType)
      : "other";
    return {
      key: row.id ?? (type === "other" ? `other-${row.street}-${row.city}` : type),
      type,
      form: partyAddressRowToForm(row),
    };
  });
}

export function nextPartyAddressEntryType(entries: PartyAddressesListForm): PartyAddressEntryType | null {
  if (entries.length >= MAX_PARTY_ADDRESSES) return null;
  const used = new Set(entries.map((entry) => entry.type));
  if (!used.has("billing")) return "billing";
  if (!used.has("shipping")) return "shipping";
  return "other";
}

export type PartyContactDraft = {
  id?: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  role?: string | null;
};

export const emptyPartyContactDraft = (): PartyContactDraft => ({
  name: "",
  email: null,
  phone: null,
  role: null,
});
