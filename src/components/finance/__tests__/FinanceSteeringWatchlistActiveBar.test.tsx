/** @vitest-environment jsdom */

import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { FinanceSteeringWatchlistActiveBar } from "../FinanceSteeringWatchlistActiveBar";
import {
  FinanceSteeringLiveQueryProvider,
  useFinanceSteeringLiveQueryRegistry,
} from "../FinanceSteeringLiveQueryContext";
import {
  buildTestSteeringQuery,
  testQuerySignatureFor,
} from "./finance-steering-single-view-filters-test-harness";

const mockUpdate = vi.fn();
const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, refresh: vi.fn() }),
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string, vars?: Record<string, string>) =>
    vars?.name ? `${key}|${vars.name}` : key,
}));

vi.mock("@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists", () => ({
  updateFinanceSteeringWatchlistQuery: (args: unknown) => mockUpdate(args),
  deleteFinanceSteeringWatchlist: vi.fn(),
}));

function DraftPublisher({
  draft,
  hasUnsavedEdits,
  children,
}: {
  draft: ReturnType<typeof buildTestSteeringQuery>;
  hasUnsavedEdits: boolean;
  children: React.ReactNode;
}) {
  const registry = useFinanceSteeringLiveQueryRegistry();
  React.useEffect(() => {
    registry?.publishDraft(draft, hasUnsavedEdits);
  }, [draft, hasUnsavedEdits, registry]);
  return <>{children}</>;
}

describe("FinanceSteeringWatchlistActiveBar", () => {
  const urlQuery = buildTestSteeringQuery("tenant_default");
  const changedDraft = { ...urlQuery, primaryMetric: "cash_out_executed" as const };
  const storedSig = testQuerySignatureFor(urlQuery);

  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdate.mockResolvedValue({ steeringHref: "/dashboard/finance/steering?from=2026-01-01&a9_wl=wl-1" });
  });

  it("enables save when live draft drifts from stored watchlist", async () => {
    render(
      <FinanceSteeringLiveQueryProvider>
        <DraftPublisher draft={changedDraft} hasUnsavedEdits>
          <FinanceSteeringWatchlistActiveBar
            watchlist={{ id: "wl-1", name: "Test", querySignature: storedSig }}
            currentQuery={urlQuery}
            canMutate
            placement="shell"
          />
        </DraftPublisher>
      </FinanceSteeringLiveQueryProvider>
    );

    const saveBtn = screen.getByRole("button", {
      name: "finance.steeringA9.watchlistActive.save",
    }) as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(false);

    await act(async () => {
      fireEvent.click(saveBtn);
    });

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledWith({
        id: "wl-1",
        query: changedDraft,
      });
    });
  });

  it("disables save when URL and draft match stored watchlist", () => {
    render(
      <FinanceSteeringLiveQueryProvider>
        <DraftPublisher draft={urlQuery} hasUnsavedEdits={false}>
          <FinanceSteeringWatchlistActiveBar
            watchlist={{ id: "wl-1", name: "Test", querySignature: storedSig }}
            currentQuery={urlQuery}
            canMutate
            placement="shell"
          />
        </DraftPublisher>
      </FinanceSteeringLiveQueryProvider>
    );

    const saveBtn = screen.getByRole("button", {
      name: "finance.steeringA9.watchlistActive.save",
    }) as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(true);
  });
});
