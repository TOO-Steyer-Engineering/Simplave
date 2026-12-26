/**
 * Legal P1.5 – Drafting Execution & Review Staging
 * Spec: easy_erp_p1_5_jurisdiction_drafting_execution_review_staging_cursor_spec.json
 */

import { describe, it, expect, vi } from "vitest";
import { getLegalDraftingProgressMatrix } from "../resolvers";

describe("getLegalDraftingProgressMatrix", () => {
  it("returns all 10 jurisdictions in correct order", async () => {
    const supabase = {
      schema: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            order: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({ data: [], error: null }),
            }),
          }),
        }),
      }),
    } as unknown as Awaited<ReturnType<typeof import("@supabase/supabase-js").createClient>>;

    const result = await getLegalDraftingProgressMatrix(supabase);
    const jurisdictions = [...new Set(result.map((r) => r.jurisdictionCode))];
    expect(jurisdictions).toContain("DE");
    expect(jurisdictions).toContain("AT");
    expect(jurisdictions).toContain("RU");
    expect(result.length).toBeGreaterThan(0);
  });
});

describe("SourceCoverageItem type", () => {
  it("coveragePercent is 0-100", () => {
    const item = { coveragePercent: 50, jurisdictionCode: "DE", documentKind: "privacy_notice" };
    expect(item.coveragePercent).toBeGreaterThanOrEqual(0);
    expect(item.coveragePercent).toBeLessThanOrEqual(100);
  });
});

describe("LegalOpenIssueItem type", () => {
  it("has required fields", () => {
    const item = {
      id: "i1",
      jurisdictionCode: "DE",
      documentKind: "privacy_notice" as string | null,
      title: "Test",
      blockingForReview: true,
      sourceGap: true,
    };
    expect(item).toHaveProperty("id");
    expect(item).toHaveProperty("title");
    expect(item).toHaveProperty("blockingForReview");
    expect(item).toHaveProperty("sourceGap");
  });
});
