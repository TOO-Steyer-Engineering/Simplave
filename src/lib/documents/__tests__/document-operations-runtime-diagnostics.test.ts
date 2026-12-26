/**
 * OPS_LATER_RUNTIME_02: Tests for loader cost risk, telemetry severity,
 * permission exposure, and runtime diagnostic summary.
 */

import { describe, it, expect } from "vitest";
import {
  summarizeLoaderCostRisk,
  classifyTelemetrySeverity,
  summarizePermissionExposure,
  buildRuntimeDiagnosticSummary,
} from "../document-operations-runtime-diagnostics";
import type { PerformanceFinding, SecurityFinding, TelemetryMarker } from "../document-operations-runtime-diagnostics-types";

describe("document-operations-runtime-diagnostics", () => {
  describe("summarizeLoaderCostRisk", () => {
    it("counts high and medium severity", () => {
      const findings: PerformanceFinding[] = [
        { area: "a", findingType: "slow_aggregation", severity: "high", description: "d" },
        { area: "b", findingType: "heavy_rendering", severity: "medium", description: "d" },
      ];
      const s = summarizeLoaderCostRisk(findings);
      expect(s.highCount).toBe(1);
      expect(s.mediumCount).toBe(1);
      expect(s.total).toBe(2);
      expect(s.topAreas).toContain("a");
    });
  });

  describe("classifyTelemetrySeverity", () => {
    it("returns critical for error/fail event types", () => {
      expect(classifyTelemetrySeverity("bulk_error")).toBe("critical");
      expect(classifyTelemetrySeverity("send_fail")).toBe("critical");
    });
    it("returns high for timeout/blocked", () => {
      expect(classifyTelemetrySeverity("timeout")).toBe("high");
      expect(classifyTelemetrySeverity("blocked")).toBe("high");
    });
    it("returns info for generic events", () => {
      expect(classifyTelemetrySeverity("bulk_complete")).toBe("info");
    });
  });

  describe("summarizePermissionExposure", () => {
    it("summarizes high-severity exposure", () => {
      const findings: SecurityFinding[] = [
        { area: "portal", findingType: "portal_safety", severity: "high", description: "d" },
      ];
      const s = summarizePermissionExposure(findings);
      expect(s.highCount).toBe(1);
      expect(s.exposureSummary).toContain("high-severity");
    });
  });

  describe("buildRuntimeDiagnosticSummary", () => {
    it("builds observability by flow", () => {
      const markers: TelemetryMarker[] = [
        { flowKey: "bulk", eventType: "start", severity: "info", timestamp: "2024-01-01T00:00:00Z" },
        { flowKey: "bulk", eventType: "complete", severity: "info", timestamp: "2024-01-01T00:00:01Z" },
      ];
      const summary = buildRuntimeDiagnosticSummary([], [], markers);
      expect(summary.observability).toHaveLength(1);
      expect(summary.observability[0]!.flowKey).toBe("bulk");
      expect(summary.observability[0]!.eventCount).toBe(2);
    });
  });
});
