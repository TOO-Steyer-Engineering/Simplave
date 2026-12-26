import { describe, it, expect } from "vitest";
import {
  buildCrossModuleIntegrationSummary,
  summarizeProjectOperationalContext,
  summarizeHrOperationalContext,
  summarizeFinanceMasterContext,
  computeCrossModuleBadge,
  detectCrossModuleGaps,
} from "../document-operations-cross-module-engine";
import {
  mapToWorkspaceContextCard,
  mapToCrossModuleLinkRow,
  mapToFallbackBanner,
} from "../document-operations-cross-module-view-model";
import type { OperationCrossModuleLink } from "../document-operations-cross-module-types";

function makeLink(partial: Partial<OperationCrossModuleLink> = {}): OperationCrossModuleLink {
  return {
    id: "l1",
    tenantId: "t1",
    documentId: null,
    operationId: null,
    linkType: "project",
    externalReferenceId: "ext-1",
    externalReferenceCode: "PRJ-001",
    status: "active",
    summaryPayload: { title: "Project A", status: "active" },
    createdBy: null,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    ...partial,
  };
}

describe("document-operations-cross-module-engine", () => {
  describe("buildCrossModuleIntegrationSummary", () => {
    it("builds summary from links", () => {
      const links = [makeLink()];
      const out = buildCrossModuleIntegrationSummary(links);
      expect(out.projectContext).not.toBeNull();
      expect(out.projectContext?.projectId).toBe("ext-1");
    });

    it("returns empty when no links", () => {
      const out = buildCrossModuleIntegrationSummary([]);
      expect(out.projectContext).toBeNull();
      expect(out.gaps).toHaveLength(0);
    });
  });

  describe("summarizeProjectOperationalContext", () => {
    it("extracts project context from link", () => {
      const link = makeLink({ summaryPayload: { title: "My Project" } });
      const out = summarizeProjectOperationalContext(link);
      expect(out.title).toBe("My Project");
    });
  });

  describe("summarizeHrOperationalContext", () => {
    it("extracts HR context from link", () => {
      const link = makeLink({ linkType: "hr", summaryPayload: { name: "John" } });
      const out = summarizeHrOperationalContext(link);
      expect(out.name).toBe("John");
    });
  });

  describe("summarizeFinanceMasterContext", () => {
    it("extracts finance context from link", () => {
      const link = makeLink({ linkType: "finance_master", summaryPayload: { summary: "Invoice 123" } });
      const out = summarizeFinanceMasterContext(link);
      expect(out.summary).toBe("Invoice 123");
    });
  });

  describe("computeCrossModuleBadge", () => {
    it("returns linked when context exists", () => {
      const summary = {
        projectContext: { projectId: "p1", projectCode: "P1", title: "X", status: null },
        hrContext: null,
        financeContext: null,
        gaps: [],
        fallbackMessage: null,
      };
      expect(computeCrossModuleBadge(summary)).toBe("linked");
    });

    it("returns unavailable when gaps exist", () => {
      const summary = {
        projectContext: null,
        hrContext: null,
        financeContext: null,
        gaps: ["x"],
        fallbackMessage: "msg",
      };
      expect(computeCrossModuleBadge(summary)).toBe("unavailable");
    });
  });

  describe("detectCrossModuleGaps", () => {
    it("returns gaps from summary", () => {
      const summary = {
        projectContext: null,
        hrContext: null,
        financeContext: null,
        gaps: ["a", "b"],
        fallbackMessage: null,
      };
      expect(detectCrossModuleGaps(summary)).toEqual(["a", "b"]);
    });
  });
});

describe("document-operations-cross-module-view-model", () => {
  it("maps to workspace context card", () => {
    const summary = {
      projectContext: { projectId: "p1", projectCode: "P1", title: "X", status: null },
      hrContext: null,
      financeContext: null,
      gaps: [],
      fallbackMessage: null,
    };
    const out = mapToWorkspaceContextCard(summary);
    expect(out.projectLabel).toBe("X");
  });

  it("maps to cross module link row", () => {
    const link = makeLink();
    const out = mapToCrossModuleLinkRow(link);
    expect(out.linkType).toBe("project");
  });

  it("maps to fallback banner", () => {
    const summary = {
      projectContext: null,
      hrContext: null,
      financeContext: null,
      gaps: ["x"],
      fallbackMessage: "Unavailable",
    };
    const out = mapToFallbackBanner(summary);
    expect(out.hasGaps).toBe(true);
    expect(out.message).toBe("Unavailable");
  });
});

describe("regression: missing external records degrade gracefully", () => {
  it("empty links do not break summary", () => {
    const out = buildCrossModuleIntegrationSummary([]);
    expect(out.gaps).toHaveLength(0);
    expect(out.fallbackMessage).toBeNull();
  });
});
