import { describe, expect, it } from "vitest";

import { atlasDialogNavigateHref } from "../atlas-dialog-href";

describe("atlasDialogNavigateHref", () => {
  it("Lead-Create trägt Firmen- und Kontakt-Prefill", () => {
    expect(
      atlasDialogNavigateHref("crm_lead_create", { company: "Nordbau", contact: "Anna" }),
    ).toBe("/dashboard/crm/leads?create=1&company=Nordbau&contact=Anna");
  });

  it("Notiz-Create trägt den Titel", () => {
    expect(atlasDialogNavigateHref("note_create", { title: "Angebot" })).toBe(
      "/dashboard/notes?create=1&title=Angebot",
    );
  });

  it("Lagerbewegung und Artikel öffnen Create-Query", () => {
    expect(atlasDialogNavigateHref("inventory_article_create")).toBe(
      "/dashboard/inventory/articles?create=1",
    );
    expect(atlasDialogNavigateHref("inventory_movement_create")).toBe(
      "/dashboard/inventory/movements?create=1",
    );
  });

  it("Pipeline und Meilensteine ohne Create-Query", () => {
    expect(atlasDialogNavigateHref("crm_pipeline_open")).toBe("/dashboard/crm/pipeline");
    expect(atlasDialogNavigateHref("project_milestone_open")).toBe(
      "/dashboard/projects/reports/milestones",
    );
    expect(atlasDialogNavigateHref("project_milestone_open", { projectId: "p1" })).toBe(
      "/dashboard/projects/p1/plan/meilensteine",
    );
  });

  it("Task bleibt in-place", () => {
    expect(atlasDialogNavigateHref("task_create", { title: "X" })).toBeNull();
  });

  it("Belegscan öffnet das Scan-Modal auf Ausgabenbelegen", () => {
    expect(atlasDialogNavigateHref("receipt_scan_open")).toBe(
      "/dashboard/finance/finance-core-expense-receipts?scan=1",
    );
  });

  it("Dokument zusammenfassen öffnet In-Place-Dialog", () => {
    expect(atlasDialogNavigateHref("document_summarize_open")).toBeNull();
  });
});
