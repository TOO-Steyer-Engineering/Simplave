/** @vitest-environment jsdom */

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FinanceCashInVsCashOutPhase2Section } from "../FinanceCashInVsCashOutPhase2Section";
import { FinanceExpectedCashFlowsSection } from "../FinanceExpectedCashFlowsSection";
import { FinanceReceivablesVsLiabilitiesPhase2Client } from "../FinanceReceivablesVsLiabilitiesPhase2Client";
import type { CashInVsCashOutPhase2Data } from "@/lib/finance/cash-in-vs-cash-out-phase-2-service";
import type { ExpectedCashFlowsPageData } from "@/lib/finance/finance-expected-cash-flows-types";
import type { ReceivablesVsLiabilitiesPhase2Data } from "@/lib/finance/receivables-vs-liabilities-phase-2-service";
import type { CentralSteeringQuery } from "@/lib/finance/central-steering-query";
import { installJsdomMatchMediaStub } from "./finance-steering-single-view-filters-test-harness";

installJsdomMatchMediaStub();

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) =>
    React.createElement("a", { href }, children),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/dashboard/finance/steering",
}));

vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: ({
    value,
    "aria-label": ariaLabel,
  }: {
    value?: string;
    "aria-label"?: string;
  }) => React.createElement("input", { value: value ?? "", "aria-label": ariaLabel, readOnly: true }),
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@/lib/regional/RegionalFormattersContext", () => ({
  useRegionalFormatters: () => ({
    currency: (minor: number, code: string) => `${(minor / 100).toFixed(2)} ${code}`,
  }),
}));

const query: CentralSteeringQuery = {
  asOf: "2026-09-07",
  processFrom: "2026-06-09",
  processTo: "2026-09-07",
};

const emptyOpenAgg = {
  byCurrency: [] as { currencyCode: string; sumMinor: number }[],
  unifiedSumMinor: null,
  unifiedCurrencyCode: null,
  valuationMode: "per_currency_split" as const,
};

function labelProxy<T extends object>(): T {
  return new Proxy({} as T, { get: (_t, prop) => String(prop) });
}

describe("Finance steering one-pager compact sections", () => {
  it("cash-in vs cash-out compact: KPI-Karten, keine Foundation-Fußnoten", () => {
    const data: CashInVsCashOutPhase2Data = {
      query,
      cashInExecuted: {
        paymentCount: 2,
        byCurrency: [{ currencyCode: "EUR", sumMinor: 10000, count: 2 }],
        unifiedTotalMinor: 10000,
        unifiedTotalCurrencyCode: "EUR",
        valuationMode: "per_currency_split",
      },
      cashOutExecuted: { sumMinor: 4000, currencyCode: "EUR", rowCount: 1 },
      plannedOutflow: { sumMinor: 0, currencyCode: "EUR", rowCount: 0 },
      expensesRecorded: { sumMinor: 0, currencyCode: "EUR", rowCount: 0 },
    };
    render(
      <FinanceCashInVsCashOutPhase2Section
        compact
        data={data}
        fmt={{ currency: (minor, code) => `${minor} ${code}` }}
        labels={labelProxy()}
        formatRowCount={(count) => `count:${count}`}
        shareableHref="/dashboard/finance/steering#bewegung"
      />
    );
    expect(screen.getByText("moduleCashInTitle")).toBeTruthy();
    expect(screen.queryByText("footerNoNet")).toBeNull();
    expect(screen.queryByText("detailsBoundariesTitle")).toBeNull();
  });

  it("expected cash compact: vier Karten, keine Boundary-Essays", () => {
    const data = {
      expectationMixedCurrency: { allowed: true },
      arDisplay: {
        snapshot: {
          overdueCount: 3,
          overdue: emptyOpenAgg,
          dueTodayCount: 1,
          dueToday: emptyOpenAgg,
        },
        currencyCode: "EUR",
      },
      apDisplay: {
        aggregates: {
          overdueTotalMinor: 5000,
          overdueCount: 2,
          dueTodayTotalMinor: 1000,
          dueTodayCount: 1,
        },
        currencyCode: "EUR",
      },
      central: {
        ap: {
          plannedOutflow: { sumMinor: 0, currencyCode: "EUR", rowCount: 0 },
          executedOutflow: { sumMinor: 0, currencyCode: "EUR", rowCount: 0 },
          stock: { aggregates: { noDueDateCount: 0 } },
        },
        cashIn: {
          paymentCount: 0,
          byCurrency: [],
          unifiedTotalMinor: null,
          unifiedTotalCurrencyCode: null,
          valuationMode: "per_currency_split",
        },
      },
    } as unknown as ExpectedCashFlowsPageData;

    render(
      <FinanceExpectedCashFlowsSection
        compact
        data={data}
        fmt={{ currency: (minor, code) => `${minor} ${code}` }}
        labels={labelProxy()}
        hrefs={{
          openItemsOverdue: "/open?overdue=1",
          openItems: "/open",
          apOverdue: "/ap-overdue",
          apDueToday: "/ap-today",
        } as never}
        formatKpiCount={(count) => `n:${count}`}
      />
    );
    expect(screen.getByText("inflowOverdue")).toBeTruthy();
    expect(screen.getByText("outDueToday")).toBeTruthy();
    expect(screen.queryByText("boundariesNotForecast")).toBeNull();
    expect(screen.queryByText("tierBadgeObservedOnly")).toBeNull();
  });

  it("receivables vs liabilities embedded: Tabelle ohne Extra-Filterleiste (Komponente bleibt nutzbar; One-Pager zeigt Bestand als KPI-Karten)", () => {
    const emptyAr = {
      openCount: 0,
      openTotal: emptyOpenAgg,
      dueTodayCount: 0,
      dueToday: emptyOpenAgg,
      overdueCount: 0,
      overdue: emptyOpenAgg,
      notDueYetCount: 0,
      notDueYet: emptyOpenAgg,
      openNoDueDateCount: 0,
      openNoDueDate: emptyOpenAgg,
    };
    const data: ReceivablesVsLiabilitiesPhase2Data = {
      query,
      ar: emptyAr,
      arAging: [],
      apAggregates: {
        openTotalMinor: 0,
        dueTodayTotalMinor: 0,
        overdueTotalMinor: 0,
        noDueDateTotalMinor: 0,
        openCount: 0,
        dueTodayCount: 0,
        overdueCount: 0,
        noDueDateCount: 0,
      },
      apTotalOpenMinor: 0,
      apAging: [],
      crossDomainCurrency: { kind: "allowed_single_currency", currencyCode: "EUR" },
    };

    render(
      <FinanceReceivablesVsLiabilitiesPhase2Client
        embedded
        data={data}
        query={query}
        defaultQuery={{
          asOf: query.asOf,
          processFrom: query.processFrom,
          processTo: query.processTo,
        }}
        displayCurrencyCode="EUR"
        customers={[]}
        vendors={[]}
        legalEntities={[]}
      />
    );
    expect(screen.queryByRole("search")).toBeNull();
    expect(screen.queryByText("finance.receivablesVsLiabilitiesPhase2.pageTitle")).toBeNull();
    expect(screen.getAllByRole("table").length).toBeGreaterThan(0);
  });
});
