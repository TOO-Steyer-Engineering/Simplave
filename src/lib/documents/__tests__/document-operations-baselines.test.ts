import { describe, it, expect } from "vitest";
import {
  validateOperationalBaselinePayload,
  summarizeBaselineCompatibility,
  detectBaselineDivergence,
  summarizeBaselineImportState,
  computeBaselineBadge,
} from "../document-operations-baselines-engine";
import {
  mapToBaselineLibraryRow,
  mapToImportCard,
  mapToDivergenceBanner,
} from "../document-operations-baselines-view-model";
import type {
  OperationStandardsBaseline,
  OperationBaselineImport,
} from "../document-operations-baselines-types";

function makeBaseline(partial: Partial<OperationStandardsBaseline> = {}): OperationStandardsBaseline {
  return {
    id: "b1",
    tenantId: "t1",
    baselineCode: "BL-001",
    title: "Test Baseline",
    baselineDomain: "playbook_authoring",
    status: "published",
    versionLabel: "1.0.0",
    payload: {},
    createdBy: null,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    ...partial,
  };
}

function makeImport(partial: Partial<OperationBaselineImport> = {}): OperationBaselineImport {
  return {
    id: "i1",
    tenantId: "t1",
    baselineId: "b1",
    importDomain: "playbook_authoring",
    importStatus: "draft",
    sourceVersionLabel: "1.0.0",
    localVersionLabel: null,
    compatibilitySummary: { compatible: true },
    importedBy: null,
    importedAt: "2026-01-01",
    updatedAt: "2026-01-01",
    ...partial,
  };
}

describe("document-operations-baselines-engine", () => {
  describe("validateOperationalBaselinePayload", () => {
    it("validates supported domain", () => {
      const out = validateOperationalBaselinePayload("playbook_authoring", {});
      expect(out.valid).toBe(true);
    });

    it("rejects unsupported domain", () => {
      const out = validateOperationalBaselinePayload("unknown_domain", {});
      expect(out.valid).toBe(false);
      expect(out.errors.length).toBeGreaterThan(0);
    });
  });

  describe("summarizeBaselineCompatibility", () => {
    it("compatible when published and domain matches", () => {
      const baseline = makeBaseline({ status: "published" });
      const out = summarizeBaselineCompatibility(baseline, "playbook_authoring");
      expect(out.compatible).toBe(true);
    });

    it("incompatible when not published", () => {
      const baseline = makeBaseline({ status: "draft" });
      const out = summarizeBaselineCompatibility(baseline, "playbook_authoring");
      expect(out.compatible).toBe(false);
    });
  });

  describe("detectBaselineDivergence", () => {
    it("has divergence when import status is diverged", () => {
      const imp = makeImport({ importStatus: "diverged" });
      const out = detectBaselineDivergence(imp);
      expect(out.hasDivergence).toBe(true);
    });

    it("no divergence when imported", () => {
      const imp = makeImport({ importStatus: "imported" });
      const out = detectBaselineDivergence(imp);
      expect(out.hasDivergence).toBe(false);
    });
  });

  describe("summarizeBaselineImportState", () => {
    it("extracts state", () => {
      const imp = makeImport();
      const out = summarizeBaselineImportState(imp);
      expect(out.importId).toBe("i1");
      expect(out.sourceVersion).toBe("1.0.0");
    });
  });

  describe("computeBaselineBadge", () => {
    it("returns published for published baseline", () => {
      expect(computeBaselineBadge(makeBaseline({ status: "published" }))).toBe("published");
    });
    it("returns diverged for diverged import", () => {
      expect(computeBaselineBadge(undefined, makeImport({ importStatus: "diverged" }))).toBe("diverged");
    });
  });
});

describe("document-operations-baselines-view-model", () => {
  it("maps to baseline library row", () => {
    const baseline = makeBaseline();
    const out = mapToBaselineLibraryRow(baseline);
    expect(out.baselineCode).toBe("BL-001");
    expect(out.domain).toBe("playbook_authoring");
  });

  it("maps to import card", () => {
    const imp = makeImport();
    const baseline = makeBaseline();
    const out = mapToImportCard(imp, baseline);
    expect(out.baselineCode).toBe("BL-001");
    expect(out.sourceVersion).toBe("1.0.0");
  });

  it("maps to divergence banner", () => {
    const imports = [makeImport({ importStatus: "diverged" })];
    const out = mapToDivergenceBanner(imports);
    expect(out.hasDivergence).toBe(true);
    expect(out.importCount).toBe(1);
  });
});

describe("regression: baseline import creates draft", () => {
  it("import does not overwrite live state", () => {
    const imp = makeImport({ importStatus: "draft" });
    const state = summarizeBaselineImportState(imp);
    expect(state.status).toBe("draft");
  });
});
