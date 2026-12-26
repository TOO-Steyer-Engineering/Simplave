export const BELEGSCAN_COL_WIDTHS = {
  preview: 56,
  vendor: 200,
  date: 108,
  amount: 120,
  status: 148,
  actions: 88,
} as const;

export type BelegscanColumnId = keyof typeof BELEGSCAN_COL_WIDTHS;

export const BELEGSCAN_COL_MIN_WIDTHS = {
  preview: 48,
  vendor: 140,
  date: 88,
  amount: 96,
  status: 112,
  actions: 72,
} as const;

export const BELEGSCAN_BROWSE_STORAGE_KEY = "easy-erp:belegscan-browse-v1";

export const RECEIPT_SCAN_STATUS_VALUES = [
  "uploaded",
  "extracting",
  "needs_review",
  "ready",
  "confirmed",
  "failed",
] as const;
