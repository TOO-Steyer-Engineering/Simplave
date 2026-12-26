import { describe, expect, it } from "vitest";
import { feprListProjectTransparencyI18n } from "@/lib/finance/employee-payment-run-list-project-transparency";

describe("feprListProjectTransparencyI18n (PLCA1 P4)", () => {
  it("empty items", () => {
    expect(feprListProjectTransparencyI18n([])).toEqual({ key: "finance.fepr4.listProjectLinesEmpty" });
  });

  it("only voided lines", () => {
    expect(
      feprListProjectTransparencyI18n([
        { line_status: "voided", project_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
      ])
    ).toEqual({
      key: "finance.fepr4.listProjectLinesOnlyVoided",
      params: { voided: 1 },
    });
  });

  it("included none allocated", () => {
    expect(
      feprListProjectTransparencyI18n([
        { line_status: "included", project_id: null },
        { line_status: "voided", project_id: null },
      ])
    ).toEqual({
      key: "finance.fepr4.listProjectLinesNoneAllocated",
      params: { included: 1, voided: 1 },
    });
  });

  it("included all allocated", () => {
    const pid = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    expect(
      feprListProjectTransparencyI18n([
        { line_status: "included", project_id: pid },
        { line_status: "included", project_id: pid },
      ])
    ).toEqual({
      key: "finance.fepr4.listProjectLinesAllAllocated",
      params: { included: 2, distinct: 1, voided: 0 },
    });
  });

  it("mixed allocation on included lines", () => {
    expect(
      feprListProjectTransparencyI18n([
        { line_status: "included", project_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
        { line_status: "included", project_id: null },
      ])
    ).toEqual({
      key: "finance.fepr4.listProjectLinesMixed",
      params: {
        included: 2,
        with_project: 1,
        without_project: 1,
        distinct: 1,
        voided: 0,
      },
    });
  });
});
