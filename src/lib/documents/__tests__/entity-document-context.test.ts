import { describe, expect, it } from "vitest";
import {
  buildDocumentTaskSeedEntities,
  buildDocumentTaskSeedMessage,
  buildFinanceDocumentCreateDefaults,
  canCreateSalesDocuments,
  entityDocumentPlatformPrefillHref,
  financeCoreDocumentCreatedHref,
  resolveEntityCustomerId,
} from "@/lib/documents/entity-document-context";

describe("entity-document-context", () => {
  it("builds platform prefill href for customer", () => {
    expect(
      entityDocumentPlatformPrefillHref({
        entityType: "customer",
        entityId: "cust-1",
        customerId: "cust-1",
        displayName: "Nordbau GmbH",
      }),
    ).toBe("/dashboard/documents?prefillPrimaryType=customer&prefillPrimaryId=cust-1");
  });

  it("resolves customer id from project context", () => {
    const ctx = {
      entityType: "project" as const,
      entityId: "proj-1",
      customerId: "cust-1",
      displayName: "Neubau Halle",
      customerName: "Nordbau GmbH",
    };
    expect(resolveEntityCustomerId(ctx)).toBe("cust-1");
    expect(canCreateSalesDocuments(ctx)).toBe(true);
  });

  it("builds invoice redirect href with highlight", () => {
    expect(financeCoreDocumentCreatedHref("invoice", "inv-99")).toBe(
      "/dashboard/finance/finance-core-invoices?highlight=inv-99",
    );
  });

  it("builds seed message and entities for project", () => {
    const ctx = {
      entityType: "project" as const,
      entityId: "proj-1",
      customerId: "cust-1",
      displayName: "Neubau Halle",
      customerName: "Nordbau GmbH",
    };
    expect(buildDocumentTaskSeedMessage(ctx, "invoice")).toContain("Neubau Halle");
    expect(buildDocumentTaskSeedEntities(ctx)).toEqual({
      customer_id: "cust-1",
      customer_name: "Nordbau GmbH",
      project_id: "proj-1",
      project_name: "Neubau Halle",
    });
    expect(buildFinanceDocumentCreateDefaults(ctx)).toEqual({
      customerId: "cust-1",
      notesInternal: "Projekt: Neubau Halle",
    });
  });
});
