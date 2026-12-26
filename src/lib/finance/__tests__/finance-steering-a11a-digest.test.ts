import { describe, expect, it } from "vitest";
import {
  financeSteeringDigestPeriodKeyDaily,
  financeSteeringDigestPeriodKeyWeekly,
  financeSteeringFormatDigestPlainText,
  financeSteeringMergeDigestItemsDeduped,
  type FinanceSteeringDigestItemV1,
} from "../finance-steering-a11a-digest";

describe("finance-steering-a11a-digest", () => {
  it("daily period key is UTC YYYY-MM-DD", () => {
    const ms = Date.parse("2026-04-13T15:00:00.000Z");
    expect(financeSteeringDigestPeriodKeyDaily(ms)).toBe("2026-04-13");
  });

  it("dedupes by ruleId and contextKey and caps", () => {
    const a: FinanceSteeringDigestItemV1 = {
      v: 1,
      ruleId: "r1",
      contextKey: "c1",
      titleLine: "T1",
      bodyLine: "B1",
      link: null,
    };
    const b: FinanceSteeringDigestItemV1 = { ...a, titleLine: "T2" };
    const c: FinanceSteeringDigestItemV1 = { ...a, contextKey: "c2", titleLine: "T3" };
    const merged = financeSteeringMergeDigestItemsDeduped([a], [b, c], 2);
    expect(merged.length).toBe(2);
    expect(merged[0].titleLine).toBe("T1");
  });

  it("formatDigestPlainText includes rule id and link", () => {
    const items: FinanceSteeringDigestItemV1[] = [
      {
        v: 1,
        ruleId: "a9_x",
        contextKey: "k",
        titleLine: "Title",
        bodyLine: "Body",
        link: "https://example.com/x",
      },
    ];
    const t = financeSteeringFormatDigestPlainText(items);
    expect(t).toContain("a9_x");
    expect(t).toContain("https://example.com/x");
  });

  it("weekly key is stable ISO week format", () => {
    const k = financeSteeringDigestPeriodKeyWeekly(Date.parse("2026-04-13T12:00:00.000Z"));
    expect(k).toMatch(/^\d{4}-W\d{2}$/);
  });
});
