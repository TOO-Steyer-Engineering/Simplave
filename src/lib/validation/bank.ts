/**
 * IBAN/BIC checks for company banking UI (format + mod-97 for IBAN).
 */

const PLACEHOLDER_IBAN = "MIGRATION_PLACEHOLDER_IBAN";

function expandIbanBody(iban: string): string {
  return iban
    .split("")
    .map((ch) => {
      const c = ch.toUpperCase();
      if (c >= "A" && c <= "Z") {
        return String(c.charCodeAt(0) - 55);
      }
      return c;
    })
    .join("");
}

/** Returns normalized IBAN (no spaces, upper) or null if invalid. */
export function normalizeAndValidateIban(raw: string): { ok: true; iban: string } | { ok: false; error: string } {
  const iban = raw.replace(/\s+/g, "").toUpperCase();
  if (!iban) return { ok: false, error: "EMPTY_IBAN" };
  if (iban === PLACEHOLDER_IBAN) return { ok: true, iban };

  if (!/^[A-Z0-9]+$/.test(iban) || iban.length < 15 || iban.length > 34) {
    return { ok: false, error: "INVALID_IBAN_FORMAT" };
  }

  const rearranged = iban.slice(4) + iban.slice(0, 4);
  const expanded = expandIbanBody(rearranged);
  let remainder = 0;
  for (let i = 0; i < expanded.length; i += 7) {
    const block = String(remainder) + expanded.slice(i, i + 7);
    remainder = parseInt(block, 10) % 97;
  }
  if (remainder !== 1) {
    return { ok: false, error: "INVALID_IBAN_CHECKSUM" };
  }
  return { ok: true, iban };
}

export function normalizeAndValidateBic(
  raw: string | null | undefined
): { ok: true; bic: string | null } | { ok: false; error: string } {
  if (raw == null || raw.trim() === "") return { ok: true, bic: null };
  const bic = raw.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bic)) {
    return { ok: false, error: "INVALID_BIC" };
  }
  return { ok: true, bic };
}
