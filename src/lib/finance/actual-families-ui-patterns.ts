export const AFC_BROWSE_COL_WIDTHS = {
  project: 180,
  currency: 90,
  vendor: 160,
  employee: 160,
  plan: 120,
  invoicePipeline: 130,
  invoiceIssued: 150,
  cashPayment: 150,
  vendorAp: 150,
  fepr: 130,
  netTotal: 130,
} as const;

export const AFC_BROWSE_COL_MIN_WIDTHS = {
  project: 120,
  currency: 72,
  vendor: 120,
  employee: 120,
  plan: 100,
  invoicePipeline: 100,
  invoiceIssued: 120,
  cashPayment: 120,
  vendorAp: 120,
  fepr: 100,
  netTotal: 100,
} as const;

export type ActualFamiliesBrowseColumnId = keyof typeof AFC_BROWSE_COL_WIDTHS;

/** Gesamtsumme-Spalte — gleicher Grauton wie die Summenzeile. */
export const AFC_NET_TOTAL_SURFACE_CLASS = "bg-muted/50";
