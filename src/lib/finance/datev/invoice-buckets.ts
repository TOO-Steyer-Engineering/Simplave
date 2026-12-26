import type { DatevTaxBucket } from "./types";

export type DatevInvoiceItemRow = {
  tax_rate_bps: number | null;
  line_subtotal_cents: number | null;
  line_tax_cents?: number | null;
  amount: number | null;
};

export function invoiceBucketsFromItems(items: DatevInvoiceItemRow[]): DatevTaxBucket[] {
  const byBps = new Map<number, { net: number; tax: number }>();
  for (const item of items) {
    const bps = item.tax_rate_bps ?? 0;
    const net =
      item.line_subtotal_cents != null
        ? Math.round(item.line_subtotal_cents)
        : Math.round((item.amount ?? 0) * 100);
    // Steuer wie auf der Rechnung; ältere Positionen ohne line_tax_cents rechnen aus dem Satz.
    const tax =
      item.line_tax_cents != null
        ? Math.round(item.line_tax_cents)
        : Math.round((net * bps) / 10_000);
    const sum = byBps.get(bps) ?? { net: 0, tax: 0 };
    byBps.set(bps, { net: sum.net + net, tax: sum.tax + tax });
  }
  return [...byBps.entries()]
    .sort(([a], [b]) => b - a)
    .map(([taxRateBps, { net, tax }]) => ({ taxRateBps, netMinor: net, taxMinor: tax }));
}
