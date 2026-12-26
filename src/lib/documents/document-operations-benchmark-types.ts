/**
 * P43t: Strict types for benchmark profiles, health indices, maturity domains, score payloads, comparison DTOs, and badges.
 */

export type BenchmarkProfileStatus = "draft" | "active" | "archived";

export type OperationBenchmarkProfile = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  status: BenchmarkProfileStatus;
  scoringConfig: Record<string, unknown>;
  domainWeights: Record<string, unknown>;
  createdBy: string | null;
  updatedAt: string;
};

export type OperationHealthSnapshot = {
  id: string;
  tenantId: string;
  profileId: string;
  periodType: string;
  periodStart: string;
  periodEnd: string;
  scorePayload: Record<string, unknown>;
  generatedAt: string;
  generatedBy: string | null;
};

export type OperationMaturityAssessment = {
  id: string;
  tenantId: string;
  assessmentCode: string;
  title: string;
  status: BenchmarkProfileStatus;
  scope: Record<string, unknown>;
  summary: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type HealthIndexDto = {
  domain: string;
  score: number;
  weight: number;
  label: string;
};

export type MaturityDomainDto = {
  domain: string;
  score: number;
  driverCount: number;
  label: string;
};

export type HealthSnapshotComparisonDto = {
  domain: string;
  previousScore: number;
  currentScore: number;
  delta: number;
  trend: "up" | "down" | "stable";
};

export type BenchmarkBadge = "healthy" | "improving" | "attention" | "critical";
