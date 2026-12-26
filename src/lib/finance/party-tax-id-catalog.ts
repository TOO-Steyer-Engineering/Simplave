export type PartyTaxIdSlotIndex = 1 | 2 | 3 | 4;

export type PartyTaxIdSlotDef = {
  slot: PartyTaxIdSlotIndex;
  semanticKey: string;
  labelI18nKey: string;
  required?: boolean;
  pattern?: string;
};

export type PartyTaxIdCountryProfile = {
  countryCode: string | null;
  slots: PartyTaxIdSlotDef[];
};

const FALLBACK_SLOTS: PartyTaxIdSlotDef[] = [
  {
    slot: 1,
    semanticKey: "tax_id_1",
    labelI18nKey: "financeParty.taxSlots.generic1",
  },
  {
    slot: 2,
    semanticKey: "tax_id_2",
    labelI18nKey: "financeParty.taxSlots.generic2",
  },
];

const SYSTEM_PROFILES: Record<string, PartyTaxIdSlotDef[]> = {
  DE: [
    {
      slot: 1,
      semanticKey: "vat",
      labelI18nKey: "financeParty.taxSlots.vat",
    },
    {
      slot: 2,
      semanticKey: "tax_number",
      labelI18nKey: "financeParty.taxSlots.taxNumber",
    },
  ],
  SK: [
    {
      slot: 1,
      semanticKey: "business_id",
      labelI18nKey: "financeParty.taxSlots.businessIdSk",
    },
    {
      slot: 2,
      semanticKey: "tax_number",
      labelI18nKey: "financeParty.taxSlots.taxNumberSk",
    },
    {
      slot: 3,
      semanticKey: "vat",
      labelI18nKey: "financeParty.taxSlots.vatSk",
    },
  ],
  KZ: [
    {
      slot: 1,
      semanticKey: "business_id",
      labelI18nKey: "financeParty.taxSlots.businessIdKz",
    },
  ],
};

/** Catalog countries with dedicated tax-ID profiles (union source for mail placeholders). */
export const CATALOG_TAX_ID_COUNTRIES = ["DE", "SK", "KZ"] as const;

/**
 * System land catalog for party tax-ID slots (DE / SK / KZ + generic fallback).
 * Country codes are normalized to upper-case trimmed ISO alpha-2.
 */
export function getSystemTaxIdProfile(
  countryCode: string | null | undefined,
): PartyTaxIdCountryProfile {
  const normalized =
    typeof countryCode === "string" ? countryCode.trim().toUpperCase() : "";

  if (!normalized) {
    return { countryCode: null, slots: FALLBACK_SLOTS };
  }

  const slots = SYSTEM_PROFILES[normalized];
  if (!slots) {
    return { countryCode: normalized, slots: FALLBACK_SLOTS };
  }

  return { countryCode: normalized, slots };
}

/**
 * Union of semantic keys from DE/SK/KZ catalog profiles (e.g. vat, tax_number, business_id).
 * Used for mail/template placeholder pickers — not the generic fallback tax_id_N keys.
 */
export function listCatalogTaxSemanticKeys(): string[] {
  const keys = new Set<string>();
  for (const countryCode of CATALOG_TAX_ID_COUNTRIES) {
    for (const slot of getSystemTaxIdProfile(countryCode).slots) {
      if (slot.semanticKey.startsWith("tax_id_")) continue;
      keys.add(slot.semanticKey);
    }
  }
  return [...keys].sort();
}
