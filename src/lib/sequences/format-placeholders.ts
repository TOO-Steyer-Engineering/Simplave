/** Runtime + UI preview placeholders for `format_infix` (and prefix if needed later). */

export type SequenceFormatContext = {
  customer_id?: string | null;
  customer_number?: string | null;
  vendor_id?: string | null;
  vendor_number?: string | null;
  contact_id?: string | null;
  contact_number?: string | null;
  site_code?: string | null;
  project_code?: string | null;
  employee_number?: string | null;
};

export type SequencePlaceholderDoc = {
  token: string;
  i18nKey: string;
  previewExample: string;
};

/** Documented placeholders (keep in sync with core.apply_sequence_infix_placeholders). */
export const SEQUENCE_FORMAT_PLACEHOLDER_DOCS: SequencePlaceholderDoc[] = [
  { token: "{YYYY}", i18nKey: "financeSequences.placeholders.year4", previewExample: "2026" },
  { token: "{YY}", i18nKey: "financeSequences.placeholders.year2", previewExample: "26" },
  { token: "{MM}", i18nKey: "financeSequences.placeholders.month2", previewExample: "06" },
  { token: "{M}", i18nKey: "financeSequences.placeholders.month", previewExample: "6" },
  { token: "{DD}", i18nKey: "financeSequences.placeholders.day2", previewExample: "26" },
  { token: "{D}", i18nKey: "financeSequences.placeholders.day", previewExample: "26" },
  { token: "{customer_number}", i18nKey: "financeSequences.placeholders.customerNumber", previewExample: "C-00042" },
  { token: "{customer_id}", i18nKey: "financeSequences.placeholders.customerId", previewExample: "a1b2c3d4" },
  { token: "{vendor_number}", i18nKey: "financeSequences.placeholders.vendorNumber", previewExample: "V-00012" },
  { token: "{vendor_id}", i18nKey: "financeSequences.placeholders.vendorId", previewExample: "e5f6g7h8" },
  { token: "{contact_number}", i18nKey: "financeSequences.placeholders.contactNumber", previewExample: "K-00007" },
  { token: "{contact_id}", i18nKey: "financeSequences.placeholders.contactId", previewExample: "i9j0k1l2" },
  { token: "{site_code}", i18nKey: "financeSequences.placeholders.siteCode", previewExample: "HQ" },
  { token: "{project_code}", i18nKey: "financeSequences.placeholders.projectCode", previewExample: "PRJ-001" },
  { token: "{employee_number}", i18nKey: "financeSequences.placeholders.employeeNumber", previewExample: "00015" },
];

const CONTEXT_TOKEN_MAP: Record<string, keyof SequenceFormatContext> = {
  "{customer_number}": "customer_number",
  "{customer_id}": "customer_id",
  "{vendor_number}": "vendor_number",
  "{vendor_id}": "vendor_id",
  "{contact_number}": "contact_number",
  "{contact_id}": "contact_id",
  "{site_code}": "site_code",
  "{project_code}": "project_code",
  "{employee_number}": "employee_number",
};

function contextValue(
  context: SequenceFormatContext | undefined,
  key: keyof SequenceFormatContext,
  preview: boolean
): string {
  const raw = context?.[key];
  if (raw != null && String(raw).trim() !== "") return String(raw).trim();
  if (!preview) return "";
  const doc = SEQUENCE_FORMAT_PLACEHOLDER_DOCS.find((d) => CONTEXT_TOKEN_MAP[d.token] === key);
  return doc?.previewExample ?? "";
}

/**
 * Applies date + context placeholders to the infix segment.
 * `year` overrides calendar year for {YYYY}/{YY}; month/day come from `referenceDate`.
 */
export function applySequenceFormatInfix(
  infix: string,
  opts: {
    referenceDate?: Date;
    year?: number;
    context?: SequenceFormatContext;
    preview?: boolean;
  } = {}
): string {
  const ref = opts.referenceDate ?? new Date();
  const year = opts.year ?? ref.getFullYear();
  const month = ref.getMonth() + 1;
  const day = ref.getDate();
  const preview = opts.preview ?? false;
  const context = opts.context;

  let out = infix;
  out = out.replaceAll("{YYYY}", String(year));
  out = out.replaceAll("{YY}", String(year % 100).padStart(2, "0"));
  out = out.replaceAll("{MM}", String(month).padStart(2, "0"));
  out = out.replaceAll("{M}", String(month));
  out = out.replaceAll("{DD}", String(day).padStart(2, "0"));
  out = out.replaceAll("{D}", String(day));

  for (const [token, key] of Object.entries(CONTEXT_TOKEN_MAP)) {
    out = out.replaceAll(token, contextValue(context, key, preview));
  }

  return out;
}
