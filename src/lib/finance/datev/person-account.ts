/** Build a DATEV Personenkonto from a customer/vendor number plus Debitoren-/Kreditorenkreis. */
export function personAccount(partyNumber: string | null | undefined, base: number): string | null {
  const digits = String(partyNumber ?? "").replace(/\D/g, "");
  if (!digits) return null;
  const n = Number.parseInt(digits, 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n >= base) return String(n);
  return String(base + n);
}
