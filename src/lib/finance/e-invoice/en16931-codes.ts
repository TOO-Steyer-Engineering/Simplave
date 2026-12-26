export const DEFAULT_UNIT_CODE = "C62";
export const DEFAULT_TAX_CATEGORY_CODE = "S";
export const ZERO_RATED_TAX_CATEGORY_CODE = "Z";

function trimOrEmpty(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

export function resolveUnitCode(unitCode: string | null | undefined): string {
  const trimmed = trimOrEmpty(unitCode);
  return trimmed || DEFAULT_UNIT_CODE;
}

export function resolveTaxCategoryCode(input: {
  taxRateBps: number;
  explicit?: string | null;
}): string {
  const explicit = trimOrEmpty(input.explicit).toUpperCase();
  if (explicit) return explicit;
  return input.taxRateBps > 0 ? DEFAULT_TAX_CATEGORY_CODE : ZERO_RATED_TAX_CATEGORY_CODE;
}

export function percentFromTaxRateBps(taxRateBps: number): string {
  return (taxRateBps / 100).toFixed(2);
}
