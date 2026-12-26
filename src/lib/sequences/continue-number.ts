/**
 * Fortlaufende Nummern nach einer von Hand vergebenen Nummer (Umstieg aus einem anderen System).
 * Pure, testbar.
 */

/** Letzte Zifferngruppe + 1 bei gleicher Breite: AB-2026-0105 → AB-2026-0106, Conf-261104-11 → Conf-261104-12. */
export function incrementNumber(value: string): string | null {
  const match = /^(.*?)(\d+)(\D*)$/.exec(value.trim());
  if (!match) return null;
  const [, head, digits, tail] = match;
  const next = String(BigInt(digits) + BigInt(1)).padStart(digits.length, "0");
  return `${head}${next}${tail}`;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Prefix + Infix mit Datums-Platzhaltern wie im Nummernkreis, danach nur die laufende Zahl. */
export function matchSequenceCounter(
  number: string,
  sequence: { format_prefix: string | null; format_infix: string | null },
  now: Date = new Date(),
  context?: { customer_number?: string | null; customer_id?: string | null },
): number | null {
  const yyyy = String(now.getFullYear());
  const parts: Record<string, string> = {
    "{YYYY}": yyyy,
    "{YY}": yyyy.slice(2),
    "{MM}": String(now.getMonth() + 1).padStart(2, "0"),
    "{DD}": String(now.getDate()).padStart(2, "0"),
    "{customer_number}": context?.customer_number ?? "",
    "{customer_id}": context?.customer_id ?? "",
  };
  let head = `${sequence.format_prefix ?? ""}${sequence.format_infix ?? ""}`;
  for (const [token, value] of Object.entries(parts)) head = head.split(token).join(value);
  if (/\{[^}]*\}/.test(head)) return null;
  const match = new RegExp(`^${escapeRegex(head)}(\\d+)$`).exec(number.trim());
  return match ? Number.parseInt(match[1], 10) : null;
}
