/**
 * P43l: Strict types for portfolio snapshots, executive report filters, oversight cards, health slices, and explainability summaries.
 */

export type PortfolioSnapshot = {
  id: string;
  tenantId: string;
  snapshotScope: string;
  periodType: string;
  periodStart: string;
  periodEnd: string;
  payload: Record<string, unknown>;
  generatedAt: string;
  generatedBy: string | null;
};

export type ExecutiveReportFilter = {
  documentType?: string;
  teamId?: string;
  queueId?: string;
  periodStart?: string;
  periodEnd?: string;
};

export type HealthSlice = {
  dimension: string;
  value: number;
  label: string;
  severity: "ok" | "warning" | "critical";
};

export type OversightCardDto = {
  title: string;
  value: number | string;
  trend: "up" | "down" | "neutral";
  severity: "ok" | "warning" | "critical";
};

export type ExplainabilitySummary = {
  drivers: string[];
  narrative: string;
};
