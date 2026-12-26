/** @vitest-environment jsdom */

import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { FinanceSteeringWatchlistManage } from "./FinanceSteeringWatchlistManage";
import type { FinanceSteeringWatchlistListItem } from "@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists";

const mockArchive = vi.fn();
const mockDelete = vi.fn();
const mockRefresh = vi.fn();

vi.mock("@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists", () => ({
  setFinanceSteeringWatchlistArchived: (...args: unknown[]) => mockArchive(...args),
  deleteFinanceSteeringWatchlist: (...args: unknown[]) => mockDelete(...args),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string, vars?: Record<string, string>) => {
    if (vars?.name) return `${key}|${vars.name}`;
    if (vars?.detail) return `${key}|${vars.detail}`;
    return key;
  },
}));

const row = (overrides: Partial<FinanceSteeringWatchlistListItem>): FinanceSteeringWatchlistListItem => ({
  id: "11111111-1111-4111-8111-111111111111",
  scope: "personal",
  name: "Test WL",
  updatedAt: "2026-01-01",
  isArchived: false,
  createdBySelf: true,
  querySignature: "s",
  steeringHref: "/finance/steering",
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
  ...overrides,
});

describe("FinanceSteeringWatchlistManage (A9b)", () => {
  beforeEach(() => {
    mockArchive.mockReset();
    mockDelete.mockReset();
    mockRefresh.mockReset();
    mockArchive.mockResolvedValue({});
    mockDelete.mockResolvedValue({});
    vi.stubGlobal("confirm", vi.fn(() => true));
  });

  it("calls archive when Archive is clicked", async () => {
    render(
      <FinanceSteeringWatchlistManage
        watchlists={[row({})]}
        caps={{ canManage: false, canWriteOrManage: true }}
      />
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "finance.steeringA9.watchlistManage.archiveAria|Test WL",
      })
    );
    await waitFor(() => expect(mockArchive).toHaveBeenCalledWith({ id: row({}).id, isArchived: true }));
  });

  it("calls delete after confirm", async () => {
    render(
      <FinanceSteeringWatchlistManage
        watchlists={[row({})]}
        caps={{ canManage: false, canWriteOrManage: true }}
      />
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "finance.steeringA9.watchlistManage.deleteAria|Test WL",
      })
    );
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith(row({}).id));
  });

  it("shows empty state when no rows", () => {
    render(<FinanceSteeringWatchlistManage watchlists={[]} caps={{ canManage: true, canWriteOrManage: true }} />);
    expect(screen.getByRole("status").textContent).toContain("finance.steeringA9.watchlistManage.emptyAll");
  });

  it("calls restore for archived row", async () => {
    render(
      <FinanceSteeringWatchlistManage
        watchlists={[row({ isArchived: true })]}
        caps={{ canManage: false, canWriteOrManage: true }}
      />
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "finance.steeringA9.watchlistManage.restoreAria|Test WL",
      })
    );
    await waitFor(() => expect(mockArchive).toHaveBeenCalledWith({ id: row({}).id, isArchived: false }));
  });

  it("shows mapped error text when action fails", async () => {
    mockArchive.mockResolvedValueOnce({ error: "forbidden" });
    render(
      <FinanceSteeringWatchlistManage
        watchlists={[row({})]}
        caps={{ canManage: false, canWriteOrManage: true }}
      />
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "finance.steeringA9.watchlistManage.archiveAria|Test WL",
      })
    );
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("finance.steeringA9.watchlistManage.errorForbidden")
    );
  });
});
