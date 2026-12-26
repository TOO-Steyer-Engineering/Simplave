import { buildSequencePreview, type SequencePreviewInput } from "./preview";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Next formatted number from a sequence row — does not increment next_value. */
export function suggestedNumberFromSequenceRow(
  row: SequencePreviewInput | null | undefined,
): string | null {
  if (!row) return null;
  const preview = buildSequencePreview(row).trim();
  return preview ? preview : null;
}

export async function peekCoreSequenceNumber(
  supabase: SupabaseClient,
  type: string,
): Promise<string | null> {
  const { data } = await supabase
    .schema("core")
    .from("number_sequences")
    .select("format_prefix, format_infix, padding, next_value, year")
    .eq("type", type)
    .eq("is_active", true)
    .limit(1);
  const row = Array.isArray(data) ? data[0] : data;
  return suggestedNumberFromSequenceRow((row as SequencePreviewInput | null) ?? null);
}
