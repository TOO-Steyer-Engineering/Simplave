import { describe, expect, it } from "vitest";
import {
  financeSteeringWatchlistRowFromDb,
  sortFinanceSteeringWatchlistRows,
} from "../finance-steering-watchlists";
import { financeSteeringSavedViewEnvelopeFromQuery } from "../finance-steering-saved-views";
import { normalizeFinanceSteeringSingleViewQuery } from "../finance-steering-single-view-query";

describe("finance-steering-watchlists (A9)", () => {
  const q = normalizeFinanceSteeringSingleViewQuery({
    dateFrom: "2026-01-01",
    dateTo: "2026-01-31",
    preset: "custom",
    granularity: "month",
    primaryMetric: "cash_in",
    secondaryMetric: "none",
    compareMode: "none",
    compareReference: "global",
    displayCurrencyMode: "tenant_default",
  });
  const envelope = financeSteeringSavedViewEnvelopeFromQuery(q);

  it("maps DB row to DTO", () => {
    const row = financeSteeringWatchlistRowFromDb(
      {
        id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        scope: "personal",
        name: "W1",
        updated_at: "2026-02-01T00:00:00.000Z",
        is_archived: false,
        created_by: "user-a",
        query_payload: envelope,
      },
      "user-a"
    );
    expect(row.scope).toBe("personal");
    expect(row.createdBySelf).toBe(true);
    expect(row.querySignature.length).toBeGreaterThan(10);
  });

  it("sortFinanceSteeringWatchlistRows orders tenant before personal", () => {
    const p = financeSteeringWatchlistRowFromDb(
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        scope: "personal",
        name: "P",
        updated_at: "2026-02-01T00:00:00.000Z",
        is_archived: false,
        created_by: "x",
        query_payload: envelope,
      },
      "x"
    );
    const t = financeSteeringWatchlistRowFromDb(
      {
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        scope: "tenant",
        name: "T",
        updated_at: "2026-01-01T00:00:00.000Z",
        is_archived: false,
        created_by: "y",
        query_payload: envelope,
      },
      "x"
    );
    const sorted = sortFinanceSteeringWatchlistRows([p, t]);
    expect(sorted[0].scope).toBe("tenant");
  });
});
