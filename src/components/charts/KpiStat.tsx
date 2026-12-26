/**
 * Große Kennzahl-Darstellung für KPI-Widgets (serverseitig renderbar).
 */

export type KpiCurrency = { currencyCode: string; amountMinor: number };

function formatMinor(amountMinor: number, currencyCode: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currencyCode,
      maximumFractionDigits: 2,
    }).format(amountMinor / 100);
  } catch {
    return `${(amountMinor / 100).toFixed(2)} ${currencyCode}`;
  }
}

export function KpiStat({
  value,
  unit,
  byCurrency,
  compact,
}: {
  value: number | string;
  unit?: string;
  byCurrency?: KpiCurrency[];
  compact?: boolean;
}) {
  return (
    <div className="flex h-full flex-col justify-center">
      <div className="flex items-baseline gap-2">
        <span
          className={`font-bold text-[var(--shell-text-primary)] ${compact ? "text-3xl" : "text-4xl"}`}
        >
          {value}
        </span>
        {unit ? <span className="text-sm text-[var(--shell-text-secondary)]">{unit}</span> : null}
      </div>
      {byCurrency && byCurrency.length > 0 ? (
        <ul className="mt-2 space-y-0.5">
          {byCurrency.map((c) => (
            <li key={c.currencyCode} className="text-sm text-[var(--shell-text-secondary)]">
              {formatMinor(c.amountMinor, c.currencyCode)}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
