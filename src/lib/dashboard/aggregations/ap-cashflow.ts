import type { MetricSegment } from "@/lib/dashboard/metric-types";

export type ApAgingSummaryRow = {
  bucket: string;
  count: number;
  sumRemainingMinor: number;
};

/**
 * Wandelt die AP-Aging-Zusammenfassung in Chart-Segmente um.
 * value = offene Restsumme je Bucket in Hauptwährungseinheiten (Minor/100).
 * Reihenfolge der Eingabe bleibt erhalten.
 */
export function apAgingToSegments(
  summary: ApAgingSummaryRow[],
  labelFor: (bucket: string) => string,
  colorFor: (bucket: string) => string | undefined,
): MetricSegment[] {
  return summary.map((r) => ({
    label: labelFor(r.bucket),
    value: Math.round(r.sumRemainingMinor) / 100,
    color: colorFor(r.bucket),
  }));
}
