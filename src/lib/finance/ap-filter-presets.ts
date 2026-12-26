/**
 * URL-Parameter für AP-Listen-Drilldowns (kompatibel mit finance-core-accounts-payable/page.tsx).
 * Stichtag für Fälligkeits-/Aging-Filter: serverseitig „heute“ (UTC-Datum), außer evaluationDate gesetzt.
 */

export const AP_LIST_QUERY = {
  openLiability: "apOpen",
  dueSlice: "apDueSlice",
  agingBucket: "apAging",
} as const;

/** Werte für `apDueSlice` — align mit AccountsPayableDueSlice */
export const AP_LIST_DUE_SLICE_VALUES = ["not_due", "due_today", "overdue", "no_due_date"] as const;
export type ApListDueSliceParam = (typeof AP_LIST_DUE_SLICE_VALUES)[number];

/** Werte für `apAging` — align mit AccountsPayableAgingBucket */
export const AP_LIST_AGING_VALUES = ["current", "1_30", "31_60", "61_90", "90_plus"] as const;
export type ApListAgingParam = (typeof AP_LIST_AGING_VALUES)[number];

export function isApListDueSliceParam(v: string): v is ApListDueSliceParam {
  return (AP_LIST_DUE_SLICE_VALUES as readonly string[]).includes(v);
}

export function isApListAgingParam(v: string): v is ApListAgingParam {
  return (AP_LIST_AGING_VALUES as readonly string[]).includes(v);
}
