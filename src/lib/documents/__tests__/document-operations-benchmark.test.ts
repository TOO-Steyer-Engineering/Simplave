import { describe, it, expect } from "vitest";
import {
  computeOperationalHealthIndices,
  computeOperationalMaturityScore,
  summarizeBenchmarkDomains,
  compareHealthSnapshots,
  indicesFromScorePayload,
  computeBenchmarkBadge,
} from "../document-operations-benchmark-engine";
import {
  buildBenchmarkReasoningSummary,
  summarizeMaturityDrivers,
  formatHealthIndexNarrative,
} from "../document-operations-benchmark-explain";
import {
  mapToScorecard,
  mapToTrendWidget,
  mapToMaturityCard,
  mapToExecutiveBenchmarkSummary,
} from "../document-operations-benchmark-view-model";
import type {
  OperationBenchmarkProfile,
  OperationHealthSnapshot,
  HealthIndexDto,
  MaturityDomainDto,
} from "../document-operations-benchmark-types";

function makeProfile(partial: Partial<OperationBenchmarkProfile> = {}): OperationBenchmarkProfile {
  return {
    id: "p1",
    tenantId: "t1",
    code: "BENCH-1",
    name: "Default",
    status: "active",
    scoringConfig: {},
    domainWeights: {},
    createdBy: null,
    updatedAt: "2026-01-01",
    ...partial,
  };
}

function makeSnapshot(partial: Partial<OperationHealthSnapshot> = {}): OperationHealthSnapshot {
  return {
    id: "s1",
    tenantId: "t1",
    profileId: "p1",
    periodType: "monthly",
    periodStart: "2026-01-01",
    periodEnd: "2026-01-31",
    scorePayload: { service_discipline: 80, governance_hygiene: 70, _total: 75 },
    generatedAt: "2026-01-31",
    generatedBy: null,
    ...partial,
  };
}

describe("document-operations-benchmark-engine", () => {
  describe("computeOperationalHealthIndices", () => {
    it("returns indices for all domains", () => {
      const profile = makeProfile();
      const out = computeOperationalHealthIndices(profile, {});
      expect(out.length).toBeGreaterThan(0);
      expect(out.some((i) => i.domain === "service_discipline")).toBe(true);
    });

    it("computes service score from obligations", () => {
      const profile = makeProfile();
      const out = computeOperationalHealthIndices(profile, {
        serviceObligationMet: 8,
        serviceObligationTotal: 10,
      });
      const service = out.find((i) => i.domain === "service_discipline");
      expect(service?.score).toBe(80);
    });
  });

  describe("computeOperationalMaturityScore", () => {
    it("computes weighted average", () => {
      const indices: HealthIndexDto[] = [
        { domain: "a", score: 80, weight: 1, label: "A" },
        { domain: "b", score: 60, weight: 1, label: "B" },
      ];
      expect(computeOperationalMaturityScore(indices)).toBe(70);
    });
  });

  describe("summarizeBenchmarkDomains", () => {
    it("maps indices to domains", () => {
      const indices: HealthIndexDto[] = [
        { domain: "x", score: 75, weight: 1, label: "X" },
      ];
      const out = summarizeBenchmarkDomains(indices);
      expect(out[0]?.domain).toBe("x");
      expect(out[0]?.score).toBe(75);
    });
  });

  describe("compareHealthSnapshots", () => {
    it("computes delta and trend", () => {
      const prev = makeSnapshot({ scorePayload: { service_discipline: 70 } });
      const curr = makeSnapshot({ scorePayload: { service_discipline: 85 } });
      const out = compareHealthSnapshots(prev, curr);
      expect(out.some((c) => c.domain === "service_discipline" && c.trend === "up")).toBe(true);
    });
  });

  describe("indicesFromScorePayload", () => {
    it("reconstructs indices from payload", () => {
      const profile = makeProfile();
      const payload = { service_discipline: 90, governance_hygiene: 80 };
      const out = indicesFromScorePayload(payload, profile);
      expect(out.length).toBe(2);
      expect(out.find((i) => i.domain === "service_discipline")?.score).toBe(90);
    });

    it("skips _total", () => {
      const profile = makeProfile();
      const payload = { service_discipline: 90, _total: 85 };
      const out = indicesFromScorePayload(payload, profile);
      expect(out.length).toBe(1);
    });
  });

  describe("computeBenchmarkBadge", () => {
    it("returns healthy for score >= 80", () => {
      expect(computeBenchmarkBadge(85)).toBe("healthy");
    });
    it("returns critical for score < 60", () => {
      expect(computeBenchmarkBadge(50)).toBe("critical");
    });
  });
});

describe("document-operations-benchmark-explain", () => {
  it("builds reasoning summary", () => {
    const indices: HealthIndexDto[] = [
      { domain: "a", score: 90, weight: 1, label: "A" },
      { domain: "b", score: 50, weight: 1, label: "B" },
    ];
    const out = buildBenchmarkReasoningSummary(indices, 70);
    expect(out.length).toBeGreaterThan(0);
  });

  it("summarizes maturity drivers", () => {
    const domains: MaturityDomainDto[] = [
      { domain: "x", score: 75, driverCount: 2, label: "X" },
    ];
    const out = summarizeMaturityDrivers(domains);
    expect(out[0]).toContain("75");
  });

  it("formats health index narrative", () => {
    const comparison = [
      { domain: "a", previousScore: 70, currentScore: 80, delta: 10, trend: "up" as const },
    ];
    const out = formatHealthIndexNarrative(comparison);
    expect(out[0]).toContain("↑");
  });
});

describe("document-operations-benchmark-view-model", () => {
  it("maps to scorecard", () => {
    const indices: HealthIndexDto[] = [
      { domain: "a", score: 80, weight: 1, label: "A" },
    ];
    const out = mapToScorecard(indices);
    expect(out.totalScore).toBe(80);
    expect(out.domainScores).toHaveLength(1);
  });

  it("maps to trend widget", () => {
    const comparison = [
      { domain: "a", previousScore: 70, currentScore: 80, delta: 10, trend: "up" as const },
    ];
    const out = mapToTrendWidget(comparison);
    expect(out.comparisons[0]?.delta).toBe(10);
  });

  it("maps to maturity card", () => {
    const domain: MaturityDomainDto = {
      domain: "x",
      score: 75,
      driverCount: 2,
      label: "X",
    };
    const out = mapToMaturityCard(domain);
    expect(out.label).toBe("X");
    expect(out.driverSummary).toContain("2");
  });

  it("maps to executive benchmark summary", () => {
    const indices: HealthIndexDto[] = [
      { domain: "a", score: 80, weight: 1, label: "A" },
    ];
    const domains: MaturityDomainDto[] = [
      { domain: "a", score: 80, driverCount: 1, label: "A" },
    ];
    const out = mapToExecutiveBenchmarkSummary(indices, domains);
    expect(out.totalScore).toBe(80);
    expect(out.reasoningLines.length).toBeGreaterThan(0);
  });
});
