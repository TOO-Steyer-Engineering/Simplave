import { Routes } from "@/lib/routes";

export const PARTNERS_HUB_PATH = Routes.finance.partners;

/** Selection keys that must not leak across L3 entity tabs. */
export const PARTNERS_ENTITY_SELECTION_KEYS = [
  "customerId",
  "vendorId",
  "contactId",
  "partyType",
  "employeeId",
  /** Legacy membership selection — strip on tab change / cleanup. */
  "memberId",
  "detailTab",
] as const;

export function readSearchParam(
  input: URLSearchParams | Record<string, string | undefined>,
  key: string,
): string {
  if (input instanceof URLSearchParams) return input.get(key) ?? "";
  return input[key] ?? "";
}

/** Remove all entity selection keys from a query map (keep filters like project/role). */
export function stripPartnersEntitySelection(
  params: URLSearchParams,
): URLSearchParams {
  const next = new URLSearchParams(params.toString());
  for (const key of PARTNERS_ENTITY_SELECTION_KEYS) {
    next.delete(key);
  }
  return next;
}
