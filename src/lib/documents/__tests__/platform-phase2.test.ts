import { describe, expect, it } from "vitest";
import {
  DOCUMENT_REFERENCE_ENTITY_TYPES,
  isDocumentReferenceEntityType,
  isPrimaryEntityType,
  secondaryLinkDuplicatesPrimary,
} from "../platform-phase2";

describe("platform-phase2", () => {
  it("exposes a fixed allow-list of reference entity types", () => {
    expect(DOCUMENT_REFERENCE_ENTITY_TYPES).toContain("invoice");
    expect(DOCUMENT_REFERENCE_ENTITY_TYPES).toContain("legal_entity");
    expect(DOCUMENT_REFERENCE_ENTITY_TYPES).toContain("site");
  });

  it("isDocumentReferenceEntityType rejects unknown strings", () => {
    expect(isDocumentReferenceEntityType("offer")).toBe(true);
    expect(isDocumentReferenceEntityType("not_a_type")).toBe(false);
  });

  it("isPrimaryEntityType allows none or allow-list types", () => {
    expect(isPrimaryEntityType("none")).toBe(true);
    expect(isPrimaryEntityType("project")).toBe(true);
    expect(isPrimaryEntityType("")).toBe(false);
  });

  it("secondaryLinkDuplicatesPrimary detects same type+id as primary", () => {
    expect(secondaryLinkDuplicatesPrimary("customer", "a1", "customer", "a1")).toBe(true);
    expect(secondaryLinkDuplicatesPrimary("customer", "a1", "customer", "b2")).toBe(false);
    expect(secondaryLinkDuplicatesPrimary("none", "x", "customer", "a1")).toBe(false);
    expect(secondaryLinkDuplicatesPrimary(null, null, "invoice", "i1")).toBe(false);
  });
});
