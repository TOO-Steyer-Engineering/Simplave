import type { RegionalFormatters } from "@/lib/regional";

/** Zeigt Minor-Summen pro ISO-Währung; keine Kreuz-Währungs-Summe. */
export function formatMinorTotalsByCurrency(
  fmt: RegionalFormatters,
  byCurrency: ReadonlyMap<string, bigint>
): string {
  if (byCurrency.size === 0) return "—";
  const entries = [...byCurrency.entries()].sort(([a], [b]) => a.localeCompare(b));
  return entries
    .map(([ccy, minor]) => {
      const major = Number(minor) / 100;
      return `${ccy}: ${fmt.currency(major, ccy)}`;
    })
    .join(" · ");
}
