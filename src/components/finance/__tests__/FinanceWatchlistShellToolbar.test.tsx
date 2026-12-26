/** @vitest-environment jsdom */

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FinanceWatchlistShellToolbar } from "../FinanceWatchlistShellToolbar";
import { FinanceSteeringLiveQueryProvider } from "../FinanceSteeringLiveQueryContext";

import { useSearchParams } from "next/navigation";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/finance/steering",
  useSearchParams: vi.fn(() => new URLSearchParams("a9_wl=wl-1&from=2026-01-01&to=2026-01-31")),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string, params?: Record<string, string>) =>
    params?.name ? `${key}|${params.name}` : params?.detail ? `${key}|${params.detail}` : key,
}));

vi.mock("@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists", () => ({
  updateFinanceSteeringWatchlistQuery: vi.fn(),
  deleteFinanceSteeringWatchlist: vi.fn(),
}));

describe("FinanceWatchlistShellToolbar", () => {
  it("renders active watchlist bar on steering without quick-add trigger", () => {
    render(
      <FinanceSteeringLiveQueryProvider>
        <FinanceWatchlistShellToolbar
          watchlists={[
            {
              id: "wl-1",
              scope: "personal",
              name: "test2",
              updatedAt: "2026-01-01",
              isArchived: false,
              createdBySelf: true,
              querySignature: "sig-a",
              steeringHref: "/dashboard/finance/steering?from=2026-01-01&a9_wl=wl-1",
              query: {
                dateFrom: "2026-01-01",
                dateTo: "2026-01-31",
                preset: "custom",
                granularity: "month",
                primaryMetric: "cash_in",
                secondaryMetric: "none",
                compareMode: "none",
                compareReference: "global",
                displayCurrencyMode: "tenant_default",
              },
              customerLabel: null,
              projectLabel: null,
            },
          ]}
          mutationCaps={{ canManage: false, canWriteOrManage: true }}
        />
      </FinanceSteeringLiveQueryProvider>
    );

    expect(screen.getByTestId("finance-watchlist-shell-toolbar")).toBeTruthy();
    expect(screen.queryByTestId("finance-steering-watchlist-quick-add-trigger")).toBeNull();
  });

  it("renders nothing without active watchlist on steering", () => {
    vi.mocked(useSearchParams).mockReturnValue(new URLSearchParams() as ReturnType<typeof useSearchParams>);

    render(
      <FinanceSteeringLiveQueryProvider>
        <FinanceWatchlistShellToolbar
          watchlists={[]}
          mutationCaps={{ canManage: false, canWriteOrManage: false }}
        />
      </FinanceSteeringLiveQueryProvider>
    );

    expect(screen.queryByTestId("finance-watchlist-shell-toolbar")).toBeNull();
  });
});
