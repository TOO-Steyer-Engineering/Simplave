import { describe, expect, it } from "vitest";
import {
  buildAssignmentRateMappingFoundation,
  computeFpbfBlendedPerDay,
  RATE_MAPPING_RESOLUTION_PRIORITY_ORDER,
} from "../project-cost-forecast-assignment-rate-mapping-foundation";
import type { ProjectCostForecastCalculationResult } from "@/lib/projects/project-cost-forecast-calculation";
import type { ProjectCostForecastAssignmentRateMappingRow } from "@/lib/projects/project-cost-forecast-assignment-rate-mapping-read-model";
import {
  inputContextFixture,
  planningAssignmentRow,
} from "@/lib/projects/__tests__/project-cost-forecast-input-context-fixture";

const emptyInput = inputContextFixture;

function emptyForecast(overrides: Partial<ProjectCostForecastCalculationResult> = {}): ProjectCostForecastCalculationResult {
  return {
    tenant_id: "t",
    project_id: "p",
    scenario_id: null,
    scenario_name: null,
    formula_id: "PCFC1_FPBF_SCENARIO_SUM",
    forecast_totals_by_currency: [],
    forecast_breakdown_by_cost_center: [],
    planning_assignment_entries_in_formula: false,
    load_error: null,
    ...overrides,
  };
}

describe("RATE_MAPPING_RESOLUTION_PRIORITY_ORDER", () => {
  it("hat vier feste Stufen", () => {
    expect(RATE_MAPPING_RESOLUTION_PRIORITY_ORDER).toHaveLength(4);
  });
});

describe("computeFpbfBlendedPerDay", () => {
  it("liefert null ohne Szenario", () => {
    expect(
      computeFpbfBlendedPerDay(
        { scenario_id: null, forecast_totals_by_currency: [{ currency_code: "EUR", sum_minor: BigInt(100) }] },
        5
      )
    ).toBeNull();
  });

  it("teilt erste Währungssumme durch Zellanzahl (min 1)", () => {
    const b = computeFpbfBlendedPerDay(
      {
        scenario_id: "s",
        forecast_totals_by_currency: [{ currency_code: "EUR", sum_minor: BigInt(100) }],
      },
      4
    );
    expect(b?.currency_code).toBe("EUR");
    expect(b?.minor_per_day).toBe(BigInt(25));
  });
});

describe("buildAssignmentRateMappingFoundation", () => {
  const sysId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

  it("nutzt konfigurierten System-Typ-Satz", () => {
    const mappings: ProjectCostForecastAssignmentRateMappingRow[] = [
      {
        id: "1",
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
    const input = emptyInput({
      planning_assignments: [
        planningAssignmentRow({
          planning_entry_id: "e1",
          work_date: "2026-01-02",
          employee_id: "emp",
          employee_label: "X",
          type_kind: "SYSTEM",
          system_type_id: sysId,
          custom_type_id: null,
          planning_type_label: "Office",
          note: null,
        }),
      ],
      planning_entry_count: 1,
    });
    const fc = emptyForecast({
      scenario_id: "s",
      forecast_totals_by_currency: [{ currency_code: "EUR", sum_minor: BigInt(99999) }],
    });
    const f = buildAssignmentRateMappingFoundation(input, fc, mappings);
    expect(f.cell_counts.resolved_configured).toBe(1);
    expect(f.cell_counts.fallback_blended).toBe(0);
    expect(f.preview_total_minor_same_currency).toBe(BigInt(5000));
  });

  it("fällt auf FPBF-Blend zurück ohne Konfiguration", () => {
    const input = emptyInput({
      planning_assignments: [
        planningAssignmentRow({
          planning_entry_id: "e1",
          work_date: "2026-01-02",
          employee_id: "emp",
          employee_label: "X",
          type_kind: "SYSTEM",
          system_type_id: sysId,
          custom_type_id: null,
          planning_type_label: "Office",
          note: null,
        }),
      ],
      planning_entry_count: 1,
    });
    const fc = emptyForecast({
      scenario_id: "s",
      forecast_totals_by_currency: [{ currency_code: "EUR", sum_minor: BigInt(10000) }],
    });
    const f = buildAssignmentRateMappingFoundation(input, fc, []);
    expect(f.cell_counts.fallback_blended).toBe(1);
    expect(f.preview_total_minor_same_currency).toBe(BigInt(10000));
  });
});
