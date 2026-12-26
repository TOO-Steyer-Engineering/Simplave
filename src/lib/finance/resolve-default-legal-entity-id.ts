import { isValidUuid } from "@/lib/finance/plan-budget-lines-validation";

/** Einziger aktiver Rechtsträger des Mandanten — sonst leer. */
export function soleLegalEntityId(legalEntities: { id: string }[]): string {
  return legalEntities.length === 1 ? legalEntities[0]!.id : "";
}

/** URL-/Form-Wert oder automatisch der einzige Rechtsträger. */
export function resolveLegalEntityId(
  fromQuery: string,
  legalEntities: { id: string }[],
): string {
  const trimmed = fromQuery.trim();
  if (trimmed && isValidUuid(trimmed)) return trimmed;
  return soleLegalEntityId(legalEntities);
}
