import { describe, expect, it } from "vitest";
import { filterCollectionRows } from "@/lib/work-collections/collection-search";

it("filtert nach Name", () => {
  const rows = [
    { name: "Kampagne", description: null },
    { name: "IT", description: "Drucker" },
  ];
  expect(filterCollectionRows(rows, "kamp").map((r) => r.name)).toEqual(["Kampagne"]);
  expect(filterCollectionRows(rows, "DRUCK").map((r) => r.name)).toEqual(["IT"]);
});
