import { describe, expect, it } from "vitest";
import type { DocumentsHubImplementedScopeModel, DocumentsHubScopeModelConcept } from "../documents-hub-domain-visibility-and-scope-rules";

describe("documents-hub-domain-visibility-and-scope-rules", () => {
  it("dokumentiert den implementierten Scope als global innerhalb des Tenants (nur Typ-/Konzept-Tests)", () => {
    const implemented: DocumentsHubImplementedScopeModel = {
      kind: "global_within_tenant_platform_rls",
      visibilityIsServerEnforcedRowSet: true,
    };
    expect(implemented.kind).toBe("global_within_tenant_platform_rls");
    expect(implemented.visibilityIsServerEnforcedRowSet).toBe(true);
  });

  it("trennt konzeptionell nicht umgesetzte Domänen-Mandate", () => {
    const concept: DocumentsHubScopeModelConcept = {
      kind: "domain_row_visibility_mandate",
      implemented: false,
    };
    expect(concept.implemented).toBe(false);
  });
});
