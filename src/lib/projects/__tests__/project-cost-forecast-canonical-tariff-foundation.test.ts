import { describe, it, expect } from "vitest";
import {
  TARIFF_SOURCE_ROWS,
  computeTariffArchitectureReadiness,
  buildCanonicalForecastTariffFoundation,
} from "@/lib/projects/project-cost-forecast-canonical-tariff-foundation";

describe("PCRF1 — Canonical Forecast Tariff Foundation", () => {
  it("TARIFF_SOURCE_ROWS has exactly 9 entries with unique ids and ascending ranks", () => {
    expect(TARIFF_SOURCE_ROWS).toHaveLength(9);
    const ids = TARIFF_SOURCE_ROWS.map((r) => r.id);
    expect(new Set(ids).size).toBe(9);
    for (let i = 1; i < TARIFF_SOURCE_ROWS.length; i++) {
      expect(TARIFF_SOURCE_ROWS[i].priority_rank).toBeGreaterThan(
        TARIFF_SOURCE_ROWS[i - 1].priority_rank
      );
    }
  });

  it("first two rows are canonical (default + override), third is fallback, rest are non-canonical", () => {
    expect(TARIFF_SOURCE_ROWS[0].verdict).toBe("canonical_default");
    expect(TARIFF_SOURCE_ROWS[1].verdict).toBe("canonical_override");
    expect(TARIFF_SOURCE_ROWS[2].verdict).toBe("fallback_context");
    for (const row of TARIFF_SOURCE_ROWS.slice(3)) {
      expect(["classification_only", "legacy_leftover", "excluded"]).toContain(row.verdict);
    }
  });

  describe("computeTariffArchitectureReadiness", () => {
    it("returns canonical_layer_active when configured rows > 0", () => {
      expect(computeTariffArchitectureReadiness(3, true)).toBe("canonical_layer_active");
      expect(computeTariffArchitectureReadiness(1, false)).toBe("canonical_layer_active");
    });

    it("returns canonical_layer_empty when 0 rows but FPBF blended available", () => {
      expect(computeTariffArchitectureReadiness(0, true)).toBe("canonical_layer_empty");
    });

    it("returns no_canonical_layer when 0 rows and no FPBF blended", () => {
      expect(computeTariffArchitectureReadiness(0, false)).toBe("no_canonical_layer");
    });
  });

  describe("buildCanonicalForecastTariffFoundation", () => {
    it("returns a stable structure with correct metadata", () => {
      const result = buildCanonicalForecastTariffFoundation(2, true);
      expect(result.foundation_id).toBe("PCRF1");
      expect(result.canonical_table).toBe("project_cost_forecast_assignment_rate_mappings");
      expect(result.canonical_rate_unit).toBe("minor_per_planning_day_cell");
      expect(result.source_rows).toBe(TARIFF_SOURCE_ROWS);
      expect(result.architecture_readiness).toBe("canonical_layer_active");
      expect(result.planning_types_role).toBe("classification_only_no_rate_fields");
      expect(result.legacy_handling).toBe("fenced_off_not_migrated_to_forecast");
      expect(result.future_assumption).toBe("all_forecast_rate_logic_builds_on_pcar1_table_only");
    });

    it("reflects empty canonical layer correctly", () => {
      const result = buildCanonicalForecastTariffFoundation(0, false);
      expect(result.architecture_readiness).toBe("no_canonical_layer");
    });
  });
});
