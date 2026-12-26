import { describe, it, expect } from "vitest";
import { buildAssignmentBasedForecastCalculation } from "@/lib/projects/project-cost-forecast-assignment-based-forecast-calculation";
import type { ProjectCostForecastCalculationResult } from "@/lib/projects/project-cost-forecast-calculation";
import type { ProjectCostForecastAssignmentRateMappingRow } from "@/lib/projects/project-cost-forecast-assignment-rate-mapping-read-model";
import {
  inputContextFixture,
  planningAssignmentRow,
} from "@/lib/projects/__tests__/project-cost-forecast-input-context-fixture";

function baseForecast(): ProjectCostForecastCalculationResult {
  return {
    tenant_id: "t",
    project_id: "p",
    scenario_id: "s1",
    scenario_name: null,
    formula_id: "PCFC1_FPBF_SCENARIO_SUM",
    forecast_totals_by_currency: [{ currency_code: "EUR", sum_minor: BigInt(30000) }],
    forecast_breakdown_by_cost_center: [],
    planning_assignment_entries_in_formula: false,
    load_error: null,
  };
}

function baseInput(
  assignments: ReturnType<typeof inputContextFixture>["planning_assignments"]
): ReturnType<typeof inputContextFixture> {
  return inputContextFixture({
    planning_assignments: assignments,
    distinct_day_count: 1,
    distinct_employee_assignee_count: 1,
  });
}

describe("PCAF2 — assignment-based forecast calculation", () => {
  it("sums configured system-type rate per cell", () => {
    const sysId = "00000000-0000-4000-8000-000000000001";
    const mappings: ProjectCostForecastAssignmentRateMappingRow[] = [
      {
        id: "m1",
        tenant_id: "t",
        project_id: "p",
        mapping_scope: "system_planning_type",
        system_type_id: sysId,
        currency_code: "EUR",
        rate_per_day_minor: BigInt(5000),
        rate_per_hour_minor: null,
        note: null,
      },
    ];
    const input = baseInput([
      planningAssignmentRow({
        planning_entry_id: "e1",
        work_date: "2026-01-10",
        employee_id: "emp1",
        employee_label: "A",
        type_kind: "SYSTEM",
        system_type_id: sysId,
        custom_type_id: null,
        planning_type_label: "T",
        note: null,
      }),
      planningAssignmentRow({
        planning_entry_id: "e2",
        work_date: "2026-01-11",
        employee_id: "emp1",
        employee_label: "A",
        type_kind: "SYSTEM",
        system_type_id: sysId,
        custom_type_id: null,
        planning_type_label: "T",
        note: null,
      }),
    ]);
    const fc = baseForecast();
    const r = buildAssignmentBasedForecastCalculation(input, fc, mappings);
    expect(r.foundation_id).toBe("PCAF2");
    expect(r.total_monetized_minor_same_currency).toBe(BigInt(10000));
    expect(r.breakdown_minor_same_currency.from_configured_system_planning_type).toBe(BigInt(10000));
    expect(r.breakdown_minor_same_currency.from_configured_project_default).toBe(BigInt(0));
    expect(r.breakdown_minor_same_currency.from_fpbf_blended_fallback).toBe(BigInt(0));
    expect(r.coverage.monetized_cell_count).toBe(2);
    expect(r.coverage.monetized_share_percent).toBe(100);
  });

  it("uses project default when no system mapping", () => {
    const mappings: ProjectCostForecastAssignmentRateMappingRow[] = [
      {
        id: "m1",
        tenant_id: "t",
        project_id: "p",
        mapping_scope: "project_default",
        system_type_id: null,
        currency_code: "EUR",
        rate_per_day_minor: BigInt(2000),
        rate_per_hour_minor: null,
        note: null,
      },
    ];
    const input = baseInput([
      planningAssignmentRow({
        planning_entry_id: "e1",
        work_date: "2026-01-10",
        employee_id: "emp1",
        employee_label: "A",
        type_kind: "CUSTOM",
        system_type_id: null,
        custom_type_id: "c1",
        planning_type_label: "Custom",
        note: null,
      }),
    ]);
    const r = buildAssignmentBasedForecastCalculation(input, baseForecast(), mappings);
    expect(r.total_monetized_minor_same_currency).toBe(BigInt(2000));
    expect(r.breakdown_minor_same_currency.from_configured_project_default).toBe(BigInt(2000));
  });

  it("excludes wrong-currency configured rows from total", () => {
    const sysId = "00000000-0000-4000-8000-000000000002";
    const mappings: ProjectCostForecastAssignmentRateMappingRow[] = [
      {
        id: "m1",
        tenant_id: "t",
        project_id: "p",
        mapping_scope: "system_planning_type",
        system_type_id: sysId,
        currency_code: "USD",
        rate_per_day_minor: BigInt(100),
        rate_per_hour_minor: null,
        note: null,
      },
    ];
    const input = baseInput([
      planningAssignmentRow({
        planning_entry_id: "e1",
        work_date: "2026-01-10",
        employee_id: "emp1",
        employee_label: "A",
        type_kind: "SYSTEM",
        system_type_id: sysId,
        custom_type_id: null,
        planning_type_label: "T",
        note: null,
      }),
    ]);
    const r = buildAssignmentBasedForecastCalculation(input, baseForecast(), mappings);
    expect(r.total_monetized_minor_same_currency).toBe(BigInt(0));
    expect(r.coverage.excluded_wrong_currency_cell_count).toBe(1);
    expect(r.coverage.monetized_share_percent).toBe(0);
  });
});
