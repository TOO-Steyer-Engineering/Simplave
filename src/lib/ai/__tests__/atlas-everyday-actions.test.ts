import { describe, expect, it } from "vitest";

import { everydayCrmActions } from "../atlas-crm-actions";
import { everydayInventoryActions } from "../atlas-inventory-actions";
import { everydayProjectActions } from "../atlas-project-actions";

describe("everyday module actions", () => {
  it("CRM kann Lead anlegen und Pipeline öffnen", () => {
    const ids = everydayCrmActions().map((a) => a.id);
    expect(ids).toContain("crm-lead-create");
    expect(ids).toContain("crm-pipeline-stage");
    expect(everydayCrmActions().find((a) => a.id === "crm-pipeline-stage")?.followUp.dialogId).toBe(
      "crm_pipeline_open",
    );
  });

  it("Lager kann Artikel und Bewegung anlegen", () => {
    const ids = everydayInventoryActions().map((a) => a.id);
    expect(ids).toEqual(["inventory-article-create", "inventory-movement-create"]);
  });

  it("Projekte bieten Meilenstein-Report", () => {
    expect(everydayProjectActions().map((a) => a.id)).toContain("project-milestone");
  });
});
