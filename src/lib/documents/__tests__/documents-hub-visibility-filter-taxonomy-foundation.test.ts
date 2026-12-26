import { describe, expect, it } from "vitest";
import {
  DOCUMENTS_HUB_PRIMARY_ENTITY_TYPES,
  type DocumentsHubDateStrategy,
  type DocumentsHubFilterModel,
  type DocumentsHubPrimaryEntityType,
} from "../documents-hub-visibility-filter-taxonomy-foundation";

describe("documents-hub-visibility-filter-taxonomy-foundation", () => {
  it("lists every primary entity type exactly once and matches expected DB vocabulary", () => {
    expect(DOCUMENTS_HUB_PRIMARY_ENTITY_TYPES).toEqual([
      "none",
      "invoice",
      "offer",
      "order",
      "project",
      "employee",
      "vendor",
      "customer",
      "legal_entity",
      "site",
    ]);
    expect(new Set(DOCUMENTS_HUB_PRIMARY_ENTITY_TYPES).size).toBe(
      DOCUMENTS_HUB_PRIMARY_ENTITY_TYPES.length
    );
  });

  it("accepts a minimal filter model shape", () => {
    const f: DocumentsHubFilterModel = {
      queryText: "test",
      primaryEntityType: "invoice" satisfies DocumentsHubPrimaryEntityType,
      dateFrom: "2026-01-01",
      dateTo: "2026-12-31",
      dateStrategy: "hub_list_created_at" satisfies DocumentsHubDateStrategy,
    };
    expect(f.primaryEntityType).toBe("invoice");
  });
});
