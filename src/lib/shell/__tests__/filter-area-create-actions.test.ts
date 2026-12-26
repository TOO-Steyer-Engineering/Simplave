/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import {
  filterAreaCreateActions,
  type AreaCreateAction,
} from "../filter-area-create-actions";

const sample: AreaCreateAction[] = [
  {
    id: "lager.article",
    areaKey: "lager",
    labelKey: "inventory.createArticle",
    permissionAnyOf: ["inventory.write", "inventory.manage"],
  },
  {
    id: "lager.warehouse",
    areaKey: "lager",
    labelKey: "inventory.createWarehouse",
    permissionAnyOf: ["inventory.manage"],
  },
];

describe("filterAreaCreateActions", () => {
  it("blendet Einträge ohne Permission aus", () => {
    const granted = new Set(["inventory.write"]);
    expect(filterAreaCreateActions(sample, granted).map((a) => a.id)).toEqual([
      "lager.article",
    ]);
  });

  it("liefert leer wenn nichts passt", () => {
    expect(filterAreaCreateActions(sample, new Set())).toEqual([]);
  });
});
