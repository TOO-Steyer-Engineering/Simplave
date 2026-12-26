import { applySequenceFormatInfix } from "./format-placeholders";

export type SequencePreviewInput = {
  format_prefix: string | null;
  format_infix: string | null;
  padding: number;
  next_value: number;
  year: number | null;
};

/**
 * Builds the same preview string as core.next_number (for the current next_value, without incrementing).
 */
export function buildSequencePreview(
  seq: SequencePreviewInput,
  referenceYear: number = new Date().getFullYear()
): string {
  const year = seq.year ?? referenceYear;
  const ref = new Date(referenceYear, new Date().getMonth(), new Date().getDate());
  const infix = applySequenceFormatInfix(seq.format_infix ?? "", {
    referenceDate: ref,
    year,
    preview: true,
  });
  // Platzhalter (z. B. Kundennummer) auch im Präfix, wie core.next_number_or_null.
  const prefix = applySequenceFormatInfix(seq.format_prefix ?? "", { referenceDate: ref, year, preview: true });
  const num = String(seq.next_value).padStart(Math.max(0, seq.padding), "0");
  return `${prefix}${infix}${num}`;
}
