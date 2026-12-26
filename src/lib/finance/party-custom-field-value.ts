/**
 * Parse finance_plus.custom_field_values.value (jsonb) to a display/edit string.
 */
export function parseFinancePlusCustomFieldValue(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "object" && value !== null && "text" in value) {
    const text = (value as { text: unknown }).text;
    if (typeof text === "string") return text;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}

/** Serialize a draft string for finance_plus.custom_field_values.value (jsonb). */
export function serializeFinancePlusCustomFieldValue(raw: string): string {
  return raw;
}
