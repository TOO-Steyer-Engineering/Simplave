/**
 * A3 — Währungswahre Aggregation für Finance Steering (Zahlungseingänge / offene Forderungen).
 * Keine stillen FX-Heuristiken: einheitliche Totals nur bei genau einer Dokumentwährung im Fenster.
 */

export type CurrencyMinorSlice = {
  readonly currencyCode: string;
  readonly sumMinor: number;
  readonly count: number;
};

/** Modus gemäß FINANCE_STEERING_MULTI_CURRENCY_AGGREGATION_SPEC (K1–K7). */
export type SteeringCurrencyValuationMode =
  | "per_currency_split"
  | "mixed_without_total"
  | "fx_valued_total";

export type PaymentInflowWindowAggregate = {
  readonly paymentCount: number;
  readonly byCurrency: readonly CurrencyMinorSlice[];
  /**
   * Einheitliche Fenstersumme (Minoreinheiten) nur bei genau einer aktiven Dokumentwährung.
   * `null`, wenn mehrere Währungen mit Zahlungsvolumen > 0 — kein stiller Mix.
   */
  readonly unifiedTotalMinor: number | null;
  readonly unifiedTotalCurrencyCode: string | null;
  readonly valuationMode: SteeringCurrencyValuationMode;
};

export type OpenReceivablesWindowAggregate = {
  readonly openCount: number;
  readonly overdueCount: number;
  readonly byCurrency: readonly {
    readonly currencyCode: string;
    readonly sumOpenMinor: number;
    readonly sumOverdueMinor: number;
  }[];
  readonly unifiedOpenMinor: number | null;
  readonly unifiedOpenCurrencyCode: string | null;
  readonly unifiedOverdueMinor: number | null;
  readonly unifiedOverdueCurrencyCode: string | null;
  readonly valuationMode: SteeringCurrencyValuationMode;
};

/** Technischer Platzhalter, wenn die DB kein ISO-4217-Feld liefert; **nicht** die Tenant-Anzeigewährung. */
const ISO_FALLBACK = "EUR";

/**
 * Normalisiert ein Rohfeld `currency_code` aus der DB: trim + upper; bei leer/null der kanonische ISO-Platzhalter.
 * Dient der **Daten-Bucketung** (Aggregation, CSV-Zeilen, Read-Models), nicht der regionalen UI-Formatierung
 * (`loadEffectiveRegionalSettings` / `formatCurrencyRegional`).
 */
export function normalizeFinanceCurrencyCode(raw: string | null | undefined): string {
  const t = (raw ?? "").trim().toUpperCase();
  return t.length > 0 ? t : ISO_FALLBACK;
}

function mergeCurrencySlices(
  target: Map<string, { sumMinor: number; count: number }>,
  slices: readonly { currencyCode: string; sumMinor: number; count: number }[]
): void {
  for (const s of slices) {
    const code = normalizeFinanceCurrencyCode(s.currencyCode);
    const cur = target.get(code) ?? { sumMinor: 0, count: 0 };
    cur.sumMinor += s.sumMinor;
    cur.count += s.count;
    target.set(code, cur);
  }
}

/**
 * Offene Beträge (Minoreinheiten) pro Dokumentwährung — gleicher Vertrag wie Payment-Inflow (kein stiller Mix).
 */
export type OpenAmountMinorByCurrencyAggregate = {
  readonly byCurrency: readonly { currencyCode: string; sumMinor: number }[];
  readonly unifiedSumMinor: number | null;
  readonly unifiedCurrencyCode: string | null;
  readonly valuationMode: SteeringCurrencyValuationMode;
};

export function aggregateOpenAmountCentsByCurrency(
  rows: readonly { open_amount_cents: number; currency_code: string | null }[]
): OpenAmountMinorByCurrencyAggregate {
  const merged = new Map<string, number>();
  for (const r of rows) {
    const code = normalizeFinanceCurrencyCode(r.currency_code);
    merged.set(code, (merged.get(code) ?? 0) + r.open_amount_cents);
  }

  const byCurrency = [...merged.entries()]
    .map(([currencyCode, sumMinor]) => ({ currencyCode, sumMinor }))
    .sort((a, b) => a.currencyCode.localeCompare(b.currencyCode));

  const activeCodes = byCurrency.filter((s) => s.sumMinor > 0).map((s) => s.currencyCode);
  const distinctActive = [...new Set(activeCodes)];

  let unifiedSumMinor: number | null = null;
  let unifiedCurrencyCode: string | null = null;
  let valuationMode: SteeringCurrencyValuationMode = "per_currency_split";

  if (distinctActive.length === 1) {
    const c = distinctActive[0]!;
    unifiedCurrencyCode = c;
    unifiedSumMinor = merged.get(c) ?? 0;
  } else if (distinctActive.length > 1) {
    valuationMode = "mixed_without_total";
  } else {
    unifiedSumMinor = 0;
  }

  return {
    byCurrency,
    unifiedSumMinor,
    unifiedCurrencyCode,
    valuationMode,
  };
}

/** KPI-/Kurztext für AR-Buckets: kein stiller Mix; leer ohne positive Beträge → „–“. */
export function formatOpenAmountMinorAggregateForDisplay(
  agg: OpenAmountMinorByCurrencyAggregate,
  formatCurrency: (minor: number, code: string) => string,
  emptyLabel = "–"
): string {
  const hasAny = agg.byCurrency.some((s) => s.sumMinor > 0);
  if (!hasAny) return emptyLabel;
  if (agg.unifiedSumMinor != null && agg.unifiedCurrencyCode) {
    return agg.unifiedSumMinor > 0
      ? formatCurrency(agg.unifiedSumMinor, agg.unifiedCurrencyCode)
      : emptyLabel;
  }
  const parts = agg.byCurrency
    .filter((s) => s.sumMinor > 0)
    .map((s) => formatCurrency(s.sumMinor, s.currencyCode));
  return parts.length > 0 ? parts.join(" · ") : emptyLabel;
}

export function mergeOpenReceivableLines(
  rows: readonly { open_amount_cents: number; is_overdue: boolean; currency_code: string | null }[]
): OpenReceivablesWindowAggregate {
  const byCur = new Map<string, { sumOpenMinor: number; sumOverdueMinor: number }>();
  let openCount = 0;
  let overdueCount = 0;

  for (const r of rows) {
    openCount += 1;
    if (r.is_overdue) overdueCount += 1;
    const code = normalizeFinanceCurrencyCode(r.currency_code);
    const cur = byCur.get(code) ?? { sumOpenMinor: 0, sumOverdueMinor: 0 };
    cur.sumOpenMinor += r.open_amount_cents;
    if (r.is_overdue) cur.sumOverdueMinor += r.open_amount_cents;
    byCur.set(code, cur);
  }

  const byCurrency = [...byCur.entries()]
    .map(([currencyCode, v]) => ({
      currencyCode,
      sumOpenMinor: v.sumOpenMinor,
      sumOverdueMinor: v.sumOverdueMinor,
    }))
    .sort((a, b) => a.currencyCode.localeCompare(b.currencyCode));

  const activeOpenCodes = byCurrency.filter((s) => s.sumOpenMinor > 0).map((s) => s.currencyCode);
  const distinctActive = [...new Set(activeOpenCodes)];

  let unifiedOpenMinor: number | null = null;
  let unifiedOpenCurrencyCode: string | null = null;
  let unifiedOverdueMinor: number | null = null;
  let unifiedOverdueCurrencyCode: string | null = null;
  let valuationMode: SteeringCurrencyValuationMode = "per_currency_split";

  if (distinctActive.length === 1) {
    const c = distinctActive[0]!;
    const slice = byCur.get(c)!;
    unifiedOpenMinor = slice.sumOpenMinor;
    unifiedOpenCurrencyCode = c;
    unifiedOverdueMinor = slice.sumOverdueMinor;
    unifiedOverdueCurrencyCode = c;
  } else if (distinctActive.length > 1) {
    valuationMode = "mixed_without_total";
  } else {
    unifiedOpenMinor = 0;
    unifiedOverdueMinor = 0;
  }

  return {
    openCount,
    overdueCount,
    byCurrency,
    unifiedOpenMinor,
    unifiedOpenCurrencyCode,
    unifiedOverdueMinor,
    unifiedOverdueCurrencyCode,
    valuationMode,
  };
}

export function aggregatePaymentRowsToWindow(
  rows: readonly { amount: number | null; currency_code: string | null }[]
): PaymentInflowWindowAggregate {
  const merged = new Map<string, { sumMinor: number; count: number }>();
  let paymentCount = 0;
  for (const r of rows) {
    paymentCount += 1;
    const code = normalizeFinanceCurrencyCode(r.currency_code);
    const minor = Math.round((r.amount ?? 0) * 100);
    const cur = merged.get(code) ?? { sumMinor: 0, count: 0 };
    cur.sumMinor += minor;
    cur.count += 1;
    merged.set(code, cur);
  }

  const byCurrency: CurrencyMinorSlice[] = [...merged.entries()]
    .map(([currencyCode, v]) => ({ currencyCode, sumMinor: v.sumMinor, count: v.count }))
    .sort((a, b) => a.currencyCode.localeCompare(b.currencyCode));

  const activeCodes = byCurrency.filter((s) => s.sumMinor > 0).map((s) => s.currencyCode);
  const distinctActive = [...new Set(activeCodes)];

  let unifiedTotalMinor: number | null = null;
  let unifiedTotalCurrencyCode: string | null = null;
  let valuationMode: SteeringCurrencyValuationMode = "per_currency_split";

  if (distinctActive.length === 1) {
    const c = distinctActive[0]!;
    unifiedTotalCurrencyCode = c;
    unifiedTotalMinor = merged.get(c)?.sumMinor ?? 0;
  } else if (distinctActive.length > 1) {
    valuationMode = "mixed_without_total";
  } else {
    unifiedTotalMinor = 0;
  }

  return {
    paymentCount,
    byCurrency,
    unifiedTotalMinor,
    unifiedTotalCurrencyCode,
    valuationMode,
  };
}

export function foldPaymentInflowBucketsWindow(
  buckets: readonly { byCurrency: readonly { currencyCode: string; sumMinor: number; count: number }[] }[]
): PaymentInflowWindowAggregate {
  const merged = new Map<string, { sumMinor: number; count: number }>();
  let paymentCount = 0;
  for (const b of buckets) {
    for (const s of b.byCurrency) {
      paymentCount += s.count;
    }
    mergeCurrencySlices(merged, b.byCurrency);
  }

  const byCurrency: CurrencyMinorSlice[] = [...merged.entries()]
    .map(([currencyCode, v]) => ({ currencyCode, sumMinor: v.sumMinor, count: v.count }))
    .sort((a, b) => a.currencyCode.localeCompare(b.currencyCode));

  const activeCodes = byCurrency.filter((s) => s.sumMinor > 0).map((s) => s.currencyCode);
  const distinctActive = [...new Set(activeCodes)];

  let unifiedTotalMinor: number | null = null;
  let unifiedTotalCurrencyCode: string | null = null;
  let valuationMode: SteeringCurrencyValuationMode = "per_currency_split";

  if (distinctActive.length === 1) {
    const c = distinctActive[0]!;
    unifiedTotalCurrencyCode = c;
    unifiedTotalMinor = merged.get(c)?.sumMinor ?? 0;
  } else if (distinctActive.length > 1) {
    valuationMode = "mixed_without_total";
  } else {
    unifiedTotalMinor = 0;
  }

  return {
    paymentCount,
    byCurrency,
    unifiedTotalMinor,
    unifiedTotalCurrencyCode,
    valuationMode,
  };
}

export function sumMinorForCurrencyInBucket(
  bucket: { byCurrency: readonly { currencyCode: string; sumMinor: number }[] },
  currencyCode: string
): number {
  const want = normalizeFinanceCurrencyCode(currencyCode);
  let sum = 0;
  for (const s of bucket.byCurrency) {
    if (normalizeFinanceCurrencyCode(s.currencyCode) === want) sum += s.sumMinor;
  }
  return sum;
}

export function paymentCountInBucket(bucket: { byCurrency: readonly { count: number }[] }): number {
  let n = 0;
  for (const s of bucket.byCurrency) n += s.count;
  return n;
}

/** KPI-/Kurztext: kein stiller Mix; leeres Fenster als „–“. */
export function summarizePaymentWindowForDisplay(
  agg: PaymentInflowWindowAggregate,
  formatCurrency: (minor: number, code: string) => string,
  emptyLabel = "–"
): string {
  if (agg.paymentCount === 0) return emptyLabel;
  if (agg.unifiedTotalMinor != null && agg.unifiedTotalCurrencyCode) {
    return agg.unifiedTotalMinor > 0
      ? formatCurrency(agg.unifiedTotalMinor, agg.unifiedTotalCurrencyCode)
      : emptyLabel;
  }
  const parts = agg.byCurrency
    .filter((s) => s.sumMinor > 0)
    .map((s) => formatCurrency(s.sumMinor, s.currencyCode));
  return parts.length > 0 ? parts.join(" · ") : emptyLabel;
}
