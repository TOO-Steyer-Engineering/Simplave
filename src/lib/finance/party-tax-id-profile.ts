import {
  getSystemTaxIdProfile,
  type PartyTaxIdSlotDef,
  type PartyTaxIdSlotIndex,
} from "./party-tax-id-catalog";

export type PartyTaxIdSlotOverride = {
  slot: PartyTaxIdSlotIndex;
  labelOverride?: string | null;
  requiredOverride?: boolean | null;
  enabled?: boolean;
};

export type EffectiveTaxIdSlot = PartyTaxIdSlotDef & {
  labelOverride?: string | null;
  enabled: boolean;
};

export type PartyTaxIdOverrideWithCountry = PartyTaxIdSlotOverride & {
  countryCode: string;
};

/** Filter tenant override rows to the active tax domicile (ISO alpha-2). */
export function overridesForCountry(
  rows: PartyTaxIdOverrideWithCountry[],
  countryCode: string | null | undefined,
): PartyTaxIdSlotOverride[] {
  const normalized =
    typeof countryCode === "string" ? countryCode.trim().toUpperCase() : "";
  if (!normalized) return [];
  return rows
    .filter((row) => row.countryCode === normalized)
    .map(({ countryCode: _c, ...override }) => override);
}

/**
 * Merge system catalog slots with tenant overrides.
 * Overrides cannot invent slots missing from the catalog (v1).
 */
export function resolveEffectiveTaxIdProfile(
  countryCode: string | null | undefined,
  overrides: PartyTaxIdSlotOverride[],
): { countryCode: string | null; slots: EffectiveTaxIdSlot[] } {
  const base = getSystemTaxIdProfile(countryCode);
  const overrideBySlot = new Map(
    overrides.map((override) => [override.slot, override]),
  );

  const slots: EffectiveTaxIdSlot[] = [];
  for (const def of base.slots) {
    const override = overrideBySlot.get(def.slot);
    if (override?.enabled === false) {
      continue;
    }

    slots.push({
      ...def,
      required: override?.requiredOverride ?? def.required,
      labelOverride: override?.labelOverride,
      enabled: true,
    });
  }

  return { countryCode: base.countryCode, slots };
}
