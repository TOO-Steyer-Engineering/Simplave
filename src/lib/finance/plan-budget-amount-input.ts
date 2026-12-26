/** Nur Ziffern und ein Dezimaltrenner (Komma oder Punkt) — keine Buchstaben. */
export function sanitizeMajorAmountInput(raw: string): string {
  let s = raw.replace(/[^\d,.]/g, "");
  const match = s.match(/^(\d*)([,.]?)(\d*)/);
  if (!match) return "";
  const sep = match[2] ?? "";
  return `${match[1]}${sep}${match[3]}`;
}

export function planAmountMinorToMajorFields(
  planAmountMinor: number,
  fractionDigits = 2,
): { revenue: string; expense: string } {
  const minor = Math.trunc(planAmountMinor);
  if (minor === 0) return { revenue: "", expense: "" };
  const absMajor = minor / 10 ** fractionDigits;
  const str = formatMajorForInput(absMajor, fractionDigits);
  if (minor < 0) return { revenue: "", expense: str };
  return { revenue: str, expense: "" };
}

function formatMajorForInput(major: number, fractionDigits: number): string {
  if (Number.isInteger(major)) return String(major);
  return major.toFixed(fractionDigits).replace(/\.?0+$/, "").replace(".", ",");
}
