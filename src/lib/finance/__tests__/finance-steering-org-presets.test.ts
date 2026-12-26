import { describe, expect, it } from "vitest";
import {
  financeSteeringOrgPresetRowFromDb,
  sortFinanceSteeringOrgPresetRows,
} from "../finance-steering-org-presets";
import { financeSteeringSavedViewEnvelopeFromQuery } from "../finance-steering-saved-views";
import { normalizeFinanceSteeringSingleViewQuery } from "../finance-steering-single-view-query";

describe("finance-steering-org-presets", () => {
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

  it("maps DB row to DTO with signature", () => {
    const row = financeSteeringOrgPresetRowFromDb(
      {
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        scope: "tenant",
        name: "T1",
        updated_at: "2026-02-01T00:00:00.000Z",
        query_payload: envelope,
        is_archived: false,
        is_recommended: true,
        created_by: "user-a",
        usage_apply_count: 0,
        usage_last_applied_at: null,
        is_archive_candidate: false,
        archive_candidate_marked_at: null,
      },
      "user-a"
    );
    expect(row.scope).toBe("tenant");
    expect(row.createdBySelf).toBe(true);
    expect(row.querySignature.length).toBeGreaterThan(10);
  });

  it("sortFinanceSteeringOrgPresetRows orders recommended first", () => {
    const a = financeSteeringOrgPresetRowFromDb(
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        scope: "team",
        name: "Old",
        updated_at: "2026-01-01T00:00:00.000Z",
        query_payload: envelope,
        is_archived: false,
        is_recommended: false,
        created_by: "x",
        usage_apply_count: 0,
        usage_last_applied_at: null,
        is_archive_candidate: false,
        archive_candidate_marked_at: null,
      },
      "y"
    );
    const b = financeSteeringOrgPresetRowFromDb(
      {
        id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        scope: "tenant",
        name: "Rec",
        updated_at: "2025-12-01T00:00:00.000Z",
        query_payload: envelope,
        is_archived: false,
        is_recommended: true,
        created_by: "x",
        usage_apply_count: 0,
        usage_last_applied_at: null,
        is_archive_candidate: false,
        archive_candidate_marked_at: null,
      },
      "y"
    );
    const sorted = sortFinanceSteeringOrgPresetRows([a, b]);
    expect(sorted[0].isRecommended).toBe(true);
  });
});
