import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseArticleMasterFields } from "../article-master-fields";

describe("parseArticleMasterFields", () => {
  it("reads serial number, manufacturer and supplier from the article form", () => {
    const form = new FormData();
    form.set("manufacturer", "  Bosch  ");
    form.set("serial_number", "SN-9");
    form.set("supplier_name", "Müller GmbH");
    expect(parseArticleMasterFields(form)).toEqual({
      manufacturer: "Bosch",
      serial_number: "SN-9",
      supplier_name: "Müller GmbH",
    });
  });

  it("stores blank optional identity fields as null", () => {
    const form = new FormData();
    form.set("manufacturer", "  ");
    expect(parseArticleMasterFields(form)).toEqual({
      manufacturer: null,
      serial_number: null,
      supplier_name: null,
    });
  });
});

describe("InventoryArticleCreateDialog identity fields", () => {
  const dialogSrc = readFileSync(
    new URL("../../../components/inventory/InventoryArticleCreateDialog.tsx", import.meta.url),
    "utf8",
  );

  it("exposes serial number, manufacturer and supplier on the article form", () => {
    expect(dialogSrc).toContain('name="serial_number"');
    expect(dialogSrc).toContain('name="manufacturer"');
    expect(dialogSrc).toContain('name="supplier_name"');
  });
});
