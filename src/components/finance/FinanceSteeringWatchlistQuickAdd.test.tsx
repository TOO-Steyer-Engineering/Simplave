/** @vitest-environment jsdom */

import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { FinanceSteeringWatchlistQuickAdd, FinanceSteeringWatchlistQuickAddDialog } from "./FinanceSteeringWatchlistQuickAdd";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";

const mockCreate = vi.fn();
const mockRefresh = vi.fn();
const mockPush = vi.fn();

vi.mock("@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists", () => ({
  createFinanceSteeringWatchlist: (...args: unknown[]) => mockCreate(...args),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh, push: mockPush }),
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

if (typeof window !== "undefined") {
  window.matchMedia = ((query: string) =>
    ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
}

const query: FinanceSteeringSingleViewQuery = {
  dateFrom: "2026-01-01",
  dateTo: "2026-01-31",
  preset: "custom",
  granularity: "month",
  primaryMetric: "cash_in",
  secondaryMetric: "none",
  compareMode: "none",
  compareReference: "global",
  displayCurrencyMode: "tenant_default",
};

describe("FinanceSteeringWatchlistQuickAdd (A9b)", () => {
  beforeEach(() => {
    mockCreate.mockReset();
    mockRefresh.mockReset();
    mockPush.mockReset();
    mockCreate.mockResolvedValue({ id: "x", steeringHref: "/finance/steering?from=2026-01-01&a9_wl=x" });
  });

  it("submits name and shows success after save", async () => {
    render(<FinanceSteeringWatchlistQuickAdd query={query} caps={{ canTenant: false, canTeam: false }} source="steering" />);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "My watch" },
    });
    fireEvent.click(screen.getByRole("button", { name: "finance.steeringA9.watchlistQuickAdd.save" }));
    await waitFor(() =>
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ name: "My watch", scope: "personal", query })
      )
    );
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith("/finance/steering?from=2026-01-01&a9_wl=x")
    );
  });

  it("maps invalid_name to translated error", async () => {
    mockCreate.mockResolvedValueOnce({ error: "invalid_name" });
    render(<FinanceSteeringWatchlistQuickAdd query={query} caps={{ canTenant: false, canTeam: false }} source="steering" />);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "x" },
    });
    fireEvent.click(screen.getByRole("button", { name: "finance.steeringA9.watchlistQuickAdd.save" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("finance.steeringA9.watchlistQuickAdd.errorInvalidName")
    );
  });

  it("shows saving label and disables inputs while the server action runs", async () => {
    let resolveSave: (v: { id: string }) => void = () => {};
    mockCreate.mockImplementation(
      () =>
        new Promise<{ id: string }>((resolve) => {
          resolveSave = resolve;
        })
    );
    render(<FinanceSteeringWatchlistQuickAdd query={query} caps={{ canTenant: true, canTeam: true }} source="steering" />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Pending test" } });
    fireEvent.click(screen.getByRole("button", { name: "finance.steeringA9.watchlistQuickAdd.save" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "finance.steeringA9.watchlistQuickAdd.saving" })).toBeTruthy()
    );
    expect((screen.getByRole("textbox") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole("combobox") as HTMLSelectElement).disabled).toBe(true);
    resolveSave({ id: "y" });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "finance.steeringA9.watchlistQuickAdd.save" })).toBeTruthy()
    );
  });

  it("dialog trigger opens modal with save form", async () => {
    render(
      <FinanceSteeringWatchlistQuickAddDialog
        query={query}
        caps={{ canTenant: false, canTeam: false }}
        source="steering"
      />
    );
    fireEvent.click(screen.getByTestId("finance-steering-watchlist-quick-add-trigger"));
    await waitFor(() =>
      expect(screen.getByRole("dialog")).toBeTruthy()
    );
    expect(screen.getByText("finance.steeringA9.watchlistQuickAdd.title")).toBeTruthy();
    expect(screen.getByTestId("finance-steering-watchlist-query-preview")).toBeTruthy();
    expect(screen.getByRole("textbox")).toBeTruthy();
  });
});
