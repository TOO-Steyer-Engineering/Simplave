import { describe, expect, it } from "vitest";
import {
  buildCanonicalAssignmentMonetizationFoundation,
  buildCanonicalMonetarySourceRows,
  CANONICAL_MONETARY_SOURCE_PRIORITY_ORDER,
  computeMonetizationReadinessSummary,
} from "../project-cost-forecast-canonical-assignment-monetization-foundation";

describe("CANONICAL_MONETARY_SOURCE_PRIORITY_ORDER", () => {
  it("ist stabil und ohne Duplikate", () => {
    expect(CANONICAL_MONETARY_SOURCE_PRIORITY_ORDER).toHaveLength(5);
    const set = new Set(CANONICAL_MONETARY_SOURCE_PRIORITY_ORDER);
    expect(set.size).toBe(5);
  });
});

describe("buildCanonicalMonetarySourceRows", () => {
  it("ordnet Ränge 1..n und weist erwartete Support-States zu", () => {
    const rows = buildCanonicalMonetarySourceRows();
    expect(rows[0]).toMatchObject({
      id: "fpbf_plan_lines_project_scenario",
      priority_rank: 1,
      support_state: "primary",
    });
    expect(rows[1]).toMatchObject({
      id: "fpbf_plan_lines_cost_center_split",
      priority_rank: 2,
      support_state: "fallback",
    });
    expect(rows.find((r) => r.id === "hr_employment_rates_unwired")?.support_state).toBe("excluded");
  });
});

describe("buildCanonicalAssignmentMonetizationFoundation", () => {
  it("enthält quantity_basis und unresolved_notes", () => {
    const f = buildCanonicalAssignmentMonetizationFoundation();
    expect(f.foundation_label).toBe("canonical_assignment_monetization_foundation");
    expect(f.quantity_basis).toBe("day_assignment_cells_count");
    expect(f.unresolved_notes).toHaveLength(1);
    expect(f.unresolved_notes[0]?.support_state).toBe("unresolved");
  });
});

describe("computeMonetizationReadinessSummary", () => {
  it("liefert ready_primary_basis bei Szenario und Planzeilen", () => {
    expect(
      computeMonetizationReadinessSummary({
        has_active_plan_scenario: true,
        plan_line_count: 2,
        assignment_cell_count: 0,
      })
    ).toBe("ready_primary_basis");
  });

  it("liefert no_plan_context ohne Szenario und ohne Planzeilen", () => {
    expect(
      computeMonetizationReadinessSummary({
        has_active_plan_scenario: false,
        plan_line_count: 0,
        assignment_cell_count: 5,
      })
    ).toBe("no_plan_context");
  });

  it("liefert partial_fallback_only bei Szenario aber ohne Planzeilen", () => {
    expect(
      computeMonetizationReadinessSummary({
        has_active_plan_scenario: true,
        plan_line_count: 0,
        assignment_cell_count: 1,
      })
    ).toBe("partial_fallback_only");
  });
});
