export type PartyDisplayKind = "customer" | "vendor";

const PREFIX: Record<PartyDisplayKind, string> = {
  customer: "K-",
  vendor: "L-",
};

/** Human-facing partner number: role prefix so SP-3 is not shared across lists. */
export function formatPartyDisplayNumber(
  kind: PartyDisplayKind,
  number: string | null | undefined,
): string | null {
  const trimmed = number?.trim() ?? "";
  if (!trimmed) return null;
  const prefix = PREFIX[kind];
  return trimmed.startsWith(prefix) ? trimmed : `${prefix}${trimmed}`;
}
