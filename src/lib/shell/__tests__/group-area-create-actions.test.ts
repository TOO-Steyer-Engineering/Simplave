/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { AREA_CREATE_ACTIONS, groupAreaCreateActions } from "../area-create-registry";
import { filterAreaCreateActions } from "../filter-area-create-actions";

describe("groupAreaCreateActions", () => {
  it("ordnet Vertrieb vor Finanzen", () => {
    const grouped = groupAreaCreateActions([...AREA_CREATE_ACTIONS]);
    expect(grouped.map((g) => g.areaKey).slice(0, 2)).toEqual(["vertrieb", "finanzen"]);
  });

  it("Finance-Write zeigt Belege auch ohne Lager-Rechte", () => {
    const actions = filterAreaCreateActions(
      AREA_CREATE_ACTIONS,
      new Set(["finance.write", "crm.write"]),
    );
    const ids = actions.map((a) => a.id);
    expect(ids).toContain("crm.lead");
    expect(ids).toContain("vertrieb.order");
    expect(ids).toContain("finanzen.invoice");
    expect(ids).toContain("finanzen.deliveryNote");
    expect(ids).toContain("finanzen.creditNote");
    expect(ids).toContain("finanzen.dunning");
    expect(ids).not.toContain("lager.article");
  });
});
