import { describe, expect, it } from "vitest";
import {
  buildPlanningHoursMonetaryResolution,
  HOURS_MONETARY_RATE_RESOLUTION_PRIORITY_ORDER,
  multiplyResolvedHoursByRateMinor,
  resolveAssignmentCellToHourlyRateMinor,
} from "../project-cost-forecast-hours-monetary-resolution";
import type { ProjectCostForecastAssignmentRateMappingRow } from "../project-cost-forecast-assignment-rate-mapping-read-model";
import { buildSystemTypeMap, projectDefaultRow } from "../project-cost-forecast-assignment-rate-mapping-foundation";
import { planningAssignmentRow } from "./project-cost-forecast-input-context-fixture";

const sysId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("PLCA1 P6 — hours monetary resolution", () => {
  it("documents resolution priority order", () => {
    expect(HOURS_MONETARY_RATE_RESOLUTION_PRIORITY_ORDER).toEqual([
      "configured_system_planning_type_hourly",
      "configured_project_default_hourly",
      "monetary_uncovered",
    ]);
  });

  it("does not use rate_per_day_minor when hourly is null (no implicit day→hour)", () => {
    const mappings: ProjectCostForecastAssignmentRateMappingRow[] = [
      {
        id: "1",
        tenant_id: "t",
        project_id: "p",
        mapping_scope: "system_planning_type",
        system_type_id: sysId,
        currency_code: "EUR",
        rate_per_day_minor: BigInt(99999),
        rate_per_hour_minor: null,
        note: null,
      },
    ];
    const row = planningAssignmentRow({
      planning_entry_id: "e1",
      work_date: "2026-01-01",
      employee_id: "e",
      employee_label: "A",
      type_kind: "SYSTEM",
      system_type_id: sysId,
      custom_type_id: null,
      planning_type_label: "T",
      note: null,
      planned_hours: 8,
      type_default_hours: null,
    });
    const sm = buildSystemTypeMap(mappings);
    const out = resolveAssignmentCellToHourlyRateMinor(row, "EUR", sm, null);
    expect(out.tag).toBe("no_hourly_rate");
  });

  it("resolves configured system hourly rate before project default", () => {
    const mappings: ProjectCostForecastAssignmentRateMappingRow[] = [
      {
        id: "s",
        tenant_id: "t",
        project_id: "p",
        mapping_scope: "system_planning_type",
        system_type_id: sysId,
        currency_code: "EUR",
        rate_per_day_minor: BigInt(100),
        rate_per_hour_minor: BigInt(5000),
        note: null,
      },
      {
        id: "d",
        tenant_id: "t",
        project_id: "p",
        mapping_scope: "project_default",
        system_type_id: null,
        currency_code: "EUR",
        rate_per_day_minor: BigInt(200),
        rate_per_hour_minor: BigInt(8000),
        note: null,
      },
    ];
    const row = planningAssignmentRow({
      planning_entry_id: "e1",
      work_date: "2026-01-01",
      employee_id: "e",
      employee_label: "A",
      type_kind: "SYSTEM",
      system_type_id: sysId,
      custom_type_id: null,
      planning_type_label: "T",
      note: null,
      planned_hours: 2,
      type_default_hours: null,
    });
    const sm = buildSystemTypeMap(mappings);
    const def = projectDefaultRow(mappings);
    const m = buildPlanningHoursMonetaryResolution(row, "EUR", sm, def);
    expect(m.kind).toBe("monetary_resolved");
    if (m.kind === "monetary_resolved") {
      expect(m.rate_per_hour_minor).toBe(BigInt(5000));
      expect(m.cell_minor).toBe(BigInt(10000));
    }
  });

  it("uses project default hourly when system row has no hourly rate", () => {
    const mappings: ProjectCostForecastAssignmentRateMappingRow[] = [
      {
        id: "s",
        tenant_id: "t",
        project_id: "p",
        mapping_scope: "system_planning_type",
        system_type_id: sysId,
        currency_code: "EUR",
        rate_per_day_minor: BigInt(100),
        rate_per_hour_minor: null,
        note: null,
      },
      {
        id: "d",
        tenant_id: "t",
        project_id: "p",
        mapping_scope: "project_default",
        system_type_id: null,
        currency_code: "EUR",
        rate_per_day_minor: BigInt(200),
        rate_per_hour_minor: BigInt(3000),
        note: null,
      },
    ];
    const row = planningAssignmentRow({
      planning_entry_id: "e1",
      work_date: "2026-01-01",
      employee_id: "e",
      employee_label: "A",
      type_kind: "SYSTEM",
      system_type_id: sysId,
      custom_type_id: null,
      planning_type_label: "T",
      note: null,
      planned_hours: 1,
      type_default_hours: null,
    });
    const sm = buildSystemTypeMap(mappings);
    const def = projectDefaultRow(mappings);
    const m = buildPlanningHoursMonetaryResolution(row, "EUR", sm, def);
    expect(m.kind).toBe("monetary_resolved");
    if (m.kind === "monetary_resolved") {
      expect(m.rate_per_hour_minor).toBe(BigInt(3000));
    }
  });

  it("marks monetary_uncovered when no hourly mapping exists but hours are resolved", () => {
    const row = planningAssignmentRow({
      planning_entry_id: "e1",
      work_date: "2026-01-01",
      employee_id: "e",
      employee_label: "A",
      type_kind: "SYSTEM",
      system_type_id: sysId,
      custom_type_id: null,
      planning_type_label: "T",
      note: null,
      planned_hours: 5,
      type_default_hours: null,
    });
    const m = buildPlanningHoursMonetaryResolution(row, "EUR", new Map(), null);
    expect(m).toEqual({ kind: "monetary_uncovered", reason: "no_mapping_hourly_rate" });
  });

  it("skips monetary for hours uncovered (separate from monetary_uncovered)", () => {
    const row = planningAssignmentRow({
      planning_entry_id: "e1",
      work_date: "2026-01-01",
      employee_id: "e",
      employee_label: "A",
      type_kind: "SYSTEM",
      system_type_id: sysId,
      custom_type_id: null,
      planning_type_label: "T",
      note: null,
      planned_hours: null,
      type_default_hours: null,
    });
    const m = buildPlanningHoursMonetaryResolution(row, "EUR", new Map(), null);
    expect(m.kind).toBe("skipped_hours_uncovered");
  });

  it("multiplyResolvedHoursByRateMinor rounds fractional hours", () => {
    expect(multiplyResolvedHoursByRateMinor(2.5, BigInt(1000))).toBe(BigInt(2500));
  });

  it("P8P9: resolves hourly in non-primary currency as monetary_resolved (basis in row currency)", () => {
    const mappings: ProjectCostForecastAssignmentRateMappingRow[] = [
      {
        id: "s",
        tenant_id: "t",
        project_id: "p",
        mapping_scope: "system_planning_type",
        system_type_id: sysId,
        currency_code: "CHF",
        rate_per_day_minor: BigInt(100),
        rate_per_hour_minor: BigInt(10000),
        note: null,
      },
    ];
    const row = planningAssignmentRow({
      planning_entry_id: "e1",
      work_date: "2026-01-01",
      employee_id: "e",
      employee_label: "A",
      type_kind: "SYSTEM",
      system_type_id: sysId,
      custom_type_id: null,
      planning_type_label: "T",
      note: null,
      planned_hours: 2,
      type_default_hours: null,
    });
    const sm = buildSystemTypeMap(mappings);
    const m = buildPlanningHoursMonetaryResolution(row, "EUR", sm, null);
    expect(m.kind).toBe("monetary_resolved");
    if (m.kind === "monetary_resolved") {
      expect(m.currency_code).toBe("CHF");
      expect(m.cell_minor).toBe(BigInt(20000));
    }
  });
});
