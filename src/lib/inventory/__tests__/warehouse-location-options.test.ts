import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  warehouseLocationOptionLabel,
  warehouseLocationOptions,
} from "../warehouse-location-options";

const dialogSrc = readFileSync(
  new URL("../../../components/inventory/InventoryWarehouseCreateDialog.tsx", import.meta.url),
  "utf8",
);
const actionSrc = readFileSync(
  new URL("../../../app/(main)/dashboard/inventory/articles/actions.ts", import.meta.url),
  "utf8",
);

describe("warehouseLocationOptionLabel", () => {
  it("joins name and address for the Lagerort dropdown", () => {
    expect(
      warehouseLocationOptionLabel({
        name: "Zentrale",
        street: "Musterstr.",
        house_no: "1",
        postal_code: "10115",
        city: "Berlin",
      }),
    ).toBe("Zentrale — Musterstr. 1, 10115 Berlin");
  });

  it("falls back to the location name when no address is stored", () => {
    expect(
      warehouseLocationOptionLabel({
        name: "Baustelle",
        street: null,
        house_no: null,
        postal_code: null,
        city: null,
      }),
    ).toBe("Baustelle");
  });
});

describe("warehouseLocationOptions", () => {
  it("maps company addresses to combobox options", () => {
    expect(
      warehouseLocationOptions([
        { id: "loc-1", name: "HQ", street: "A", house_no: null, postal_code: null, city: "Berlin" },
      ]),
    ).toEqual([{ id: "loc-1", label: "HQ — A, Berlin" }]);
  });
});

describe("InventoryWarehouseCreateDialog", () => {
  it("uses the same combobox as article category, filled from company addresses", () => {
    expect(dialogSrc).toContain("CreatableCategoryCombobox");
    expect(dialogSrc).toContain("warehouseLocationOptions");
    expect(dialogSrc).not.toMatch(/name="location"/);
  });
});

describe("createWarehouseAction", () => {
  it("resolves Lagerort from the selected company address", () => {
    expect(actionSrc).toContain("warehouseLocationOptionLabel");
    expect(actionSrc).toContain("location_id");
  });
});
