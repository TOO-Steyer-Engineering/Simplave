/**
 * OPS_LATER_RUNTIME_02: View model for diagnostics panels or admin-only summaries.
 */

import type { PerformanceFinding, SecurityFinding, ObservabilitySummary } from "./document-operations-runtime-diagnostics-types";
import {
  summarizeLoaderCostRisk,
  summarizePermissionExposure,
  buildRuntimeDiagnosticSummary,
} from "./document-operations-runtime-diagnostics";
import type { TelemetryMarker } from "./document-operations-runtime-diagnostics-types";

export type LoaderCostRiskViewModel = {
  highCount: number;
  mediumCount: number;
  total: number;
  topAreas: string[];
};

export type PermissionExposureViewModel = {
  highCount: number;
  areas: string[];
  exposureSummary: string;
};

export type RuntimeDiagnosticSummaryViewModel = {
  performance: LoaderCostRiskViewModel;
  security: PermissionExposureViewModel;
  observability: ObservabilitySummary[];
};

export function mapToLoaderCostRisk(findings: PerformanceFinding[]): LoaderCostRiskViewModel {
  return summarizeLoaderCostRisk(findings);
}

export function mapToPermissionExposure(findings: SecurityFinding[]): PermissionExposureViewModel {
  return summarizePermissionExposure(findings);
}

export function mapToRuntimeDiagnosticSummary(
  performanceFindings: PerformanceFinding[],
  securityFindings: SecurityFinding[],
  markers: TelemetryMarker[]
): RuntimeDiagnosticSummaryViewModel {
  return buildRuntimeDiagnosticSummary(performanceFindings, securityFindings, markers);
}
