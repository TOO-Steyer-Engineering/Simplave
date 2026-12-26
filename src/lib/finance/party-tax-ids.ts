import type { PartyTaxIdSlotIndex } from "./party-tax-id-catalog";
import {
  resolveEffectiveTaxIdProfile,
  type PartyTaxIdSlotOverride,
} from "./party-tax-id-profile";

export type PartyTaxIdValues = {
  tax_domicile_country_code: string | null;
  tax_id_1: string | null;
  tax_id_2: string | null;
  tax_id_3: string | null;
  tax_id_4: string | null;
};

export type PartyTaxIdValidationResult =
  | { ok: true }
  | { ok: false; field: string; messageKey: string };

export type PartyTaxWriteColumns = PartyTaxIdValues & {
  vat_id: string | null;
  tax_number: string | null;
};

export type PartyTaxWriteResult =
  | { ok: true; columns: PartyTaxWriteColumns }
  | { ok: false; field: string; messageKey: string };

const SLOT_FIELD: Record<PartyTaxIdSlotIndex, keyof PartyTaxIdValues> = {
  1: "tax_id_1",
  2: "tax_id_2",
  3: "tax_id_3",
  4: "tax_id_4",
};

function slotValue(
  values: PartyTaxIdValues,
  slot: PartyTaxIdSlotIndex,
): string | null {
  return values[SLOT_FIELD[slot]];
}

function isBlank(value: string | null | undefined): boolean {
  return value == null || value.trim() === "";
}

/** Write-through: slot1 → vat_id, slot2 → tax_number. */
export function legacyVatTaxFromSlots(values: PartyTaxIdValues): {
  vat_id: string | null;
  tax_number: string | null;
} {
  return {
    vat_id: values.tax_id_1,
    tax_number: values.tax_id_2,
  };
}

/**
 * Validate visible required slots and optional regex patterns from the
 * effective tax-id profile.
 */
export function validatePartyTaxIds(
  countryCode: string | null | undefined,
  values: PartyTaxIdValues,
  overrides: PartyTaxIdSlotOverride[],
): PartyTaxIdValidationResult {
  const profile = resolveEffectiveTaxIdProfile(countryCode, overrides);

  for (const slot of profile.slots) {
    const field = SLOT_FIELD[slot.slot];
    const raw = slotValue(values, slot.slot);
    const trimmed = raw?.trim() ?? "";

    if (slot.required && isBlank(raw)) {
      return {
        ok: false,
        field,
        messageKey: "financeParty.taxIds.required",
      };
    }

    if (slot.pattern && trimmed !== "") {
      let re: RegExp;
      try {
        re = new RegExp(slot.pattern);
      } catch {
        return {
          ok: false,
          field,
          messageKey: "financeParty.taxIds.patternInvalid",
        };
      }
      if (!re.test(trimmed)) {
        return {
          ok: false,
          field,
          messageKey: "financeParty.taxIds.patternInvalid",
        };
      }
    }
  }

  return { ok: true };
}

/**
 * Resolve a mail/template semantic tax key (e.g. `vat`, `tax_number`) to the
 * value stored in the matching visible slot for the effective country profile.
 */
export function resolveTaxSemanticValue(
  _prefix: "customer" | "vendor" | string,
  semanticKey: string,
  countryCode: string | null | undefined,
  values: PartyTaxIdValues,
  overrides: PartyTaxIdSlotOverride[],
): string {
  const key = semanticKey.trim();
  if (!key) return "";

  const profile = resolveEffectiveTaxIdProfile(countryCode, overrides);
  const slot = profile.slots.find((s) => s.semanticKey === key);
  if (!slot) return "";

  return slotValue(values, slot.slot)?.trim() ?? "";
}

/**
 * Validate + build DB write columns including vat_id / tax_number sync.
 */
export function buildPartyTaxWriteColumns(
  values: PartyTaxIdValues,
  overrides: PartyTaxIdSlotOverride[],
): PartyTaxWriteResult {
  const validated = validatePartyTaxIds(
    values.tax_domicile_country_code,
    values,
    overrides,
  );
  if (!validated.ok) {
    return validated;
  }

  const legacy = legacyVatTaxFromSlots(values);
  return {
    ok: true,
    columns: {
      tax_domicile_country_code: values.tax_domicile_country_code,
      tax_id_1: values.tax_id_1,
      tax_id_2: values.tax_id_2,
      tax_id_3: values.tax_id_3,
      tax_id_4: values.tax_id_4,
      vat_id: legacy.vat_id,
      tax_number: legacy.tax_number,
    },
  };
}
