import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PaymentInflowBucket } from "@/lib/finance/finance-steering";
import { FinanceSteeringTrendPanel } from "./FinanceSteeringTrendPanel";

function bucket(
  key: string,
  label: string,
  sumMinor: number,
  currencyCode: string,
  count: number
): PaymentInflowBucket {
  return {
    key,
    label,
    byCurrency: [{ currencyCode, sumMinor, count }],
  };
}

const fmt = (minor: number, code: string) => `${minor}:${code}`;

const baseProps = {
  granularity: "month" as const,
  formatCurrency: fmt,
  barAmountCurrencyCode: "EUR",
  title: "Trend title",
  subtitle: "Trend subtitle",
  legendSum: "Legend sum",
  legendMovement: "Legend movement",
  empty: "Empty chart",
  grainLabelMonth: "Month",
  grainLabelWeek: "Week",
};

describe("FinanceSteeringTrendPanel (A4b UI-nah)", () => {
  it("zeigt leeren Zustand ohne Aktivität in den Buckets", () => {
    const html = renderToStaticMarkup(
      <FinanceSteeringTrendPanel
        {...baseProps}
        buckets={[bucket("2026-01", "2026-01", 0, "EUR", 0)]}
        usePaymentCountBars={false}
      />
    );
    expect(html).toContain("Empty chart");
    expect(html).toContain("Trend title");
  });

  it("rendert Einzelmetrik mit formatiertem Betrag", () => {
    const html = renderToStaticMarkup(
      <FinanceSteeringTrendPanel
        {...baseProps}
        buckets={[bucket("2026-01", "2026-01", 500, "EUR", 2)]}
        usePaymentCountBars={false}
      />
    );
    expect(html).toContain("500:EUR");
    expect(html).not.toContain("bg-amber-500");
  });

  it("metric_vs_metric: zwei Balkenfarben und Legenden", () => {
    const b = [bucket("2026-01", "2026-01", 100, "EUR", 1)];
    const c = [bucket("2026-01", "2026-01", 50, "EUR", 1)];
    const html = renderToStaticMarkup(
      <FinanceSteeringTrendPanel
        {...baseProps}
        buckets={b}
        usePaymentCountBars={false}
        compareBuckets={c}
        compareBarCurrencyCode="EUR"
        compareUsePaymentCountBars={false}
        primaryLegendLabel="Cash-in"
        compareLegendLabel="Outflow"
      />
    );
    expect(html).toContain("Cash-in");
    expect(html).toContain("Outflow");
    expect(html).toContain("ui-chart-bar-brand");
    expect(html).toContain("var(--chart-3)");
  });

  it("period_vs_period: rowSubLabels erscheinen im Markup", () => {
    const b = [
      bucket("2026-01", "2026-01", 80, "EUR", 1),
      bucket("2026-02", "2026-02", 120, "EUR", 1),
    ];
    const c = [
      bucket("2025-11", "2025-11", 60, "EUR", 1),
      bucket("2025-12", "2025-12", 90, "EUR", 1),
    ];
    const html = renderToStaticMarkup(
      <FinanceSteeringTrendPanel
        {...baseProps}
        buckets={b}
        usePaymentCountBars={false}
        compareBuckets={c}
        compareBarCurrencyCode="EUR"
        compareUsePaymentCountBars={false}
        primaryLegendLabel="Current"
        compareLegendLabel="Prior"
        rowSubLabels={["2025-11", "2025-12"]}
      />
    );
    expect(html).toContain("2025-11");
    expect(html).toContain("2025-12");
  });

  it("bei Längen-Mismatch der Vergleichsserie kein Compare-Layout (kein zweites Serien-Label)", () => {
    const html = renderToStaticMarkup(
      <FinanceSteeringTrendPanel
        {...baseProps}
        buckets={[bucket("a", "a", 10, "EUR", 1), bucket("b", "b", 20, "EUR", 1)]}
        usePaymentCountBars={false}
        compareBuckets={[bucket("x", "x", 5, "EUR", 1)]}
        compareBarCurrencyCode="EUR"
        primaryLegendLabel="UniquePrimaryLegendToken"
        compareLegendLabel="UniqueCompareLegendToken"
      />
    );
    expect(html).not.toContain("UniquePrimaryLegendToken");
    expect(html).not.toContain("var(--chart-3)");
  });

  it("Count-Balken: Fußnotentext und Mehrwährungs-Zeile", () => {
    const html = renderToStaticMarkup(
      <FinanceSteeringTrendPanel
        {...baseProps}
        buckets={[
          {
            key: "2026-01",
            label: "2026-01",
            byCurrency: [
              { currencyCode: "EUR", sumMinor: 100, count: 1 },
              { currencyCode: "USD", sumMinor: 200, count: 2 },
            ],
          },
        ]}
        usePaymentCountBars
        mixedCurrencyFootnote="Count footnote"
      />
    );
    expect(html).toContain("Count footnote");
    expect(html).toContain("100:EUR");
    expect(html).toContain("200:USD");
  });

  it("Chart-Container nutzt volle Breite ohne feste px-Spalten", () => {
    const html = renderToStaticMarkup(
      <FinanceSteeringTrendPanel
        {...baseProps}
        buckets={[bucket("2026-01", "2026-01", 500, "EUR", 2)]}
        usePaymentCountBars={false}
      />
    );
    expect(html).toContain("w-full min-w-0");
    expect(html).not.toContain("w-28");
    expect(html).not.toContain("min-w-[5.5rem]");
  });

  it("trendFootnote erscheint bei metric-compare-Mischskala", () => {
    const html = renderToStaticMarkup(
      <FinanceSteeringTrendPanel
        {...baseProps}
        buckets={[bucket("2026-01", "2026-01", 10, "EUR", 1)]}
        usePaymentCountBars={false}
        compareBuckets={[bucket("2026-01", "2026-01", 5, "EUR", 1)]}
        compareBarCurrencyCode="EUR"
        primaryLegendLabel="A"
        compareLegendLabel="B"
        trendFootnote="Mixed scale note"
      />
    );
    expect(html).toContain("Mixed scale note");
  });

  it("embedded: ohne Callout und ohne Marken-Chip", () => {
    const html = renderToStaticMarkup(
      <FinanceSteeringTrendPanel
        {...baseProps}
        presentation="embedded"
        buckets={[bucket("2026-01", "2026-01", 500, "EUR", 2)]}
        usePaymentCountBars={false}
      />
    );
    expect(html).not.toContain("ui-callout-brand");
    expect(html).not.toContain("ui-shell-brand-chip");
    expect(html).not.toContain("Trend title");
    expect(html).toContain("Month");
    expect(html).toContain("500:EUR");
  });
});
