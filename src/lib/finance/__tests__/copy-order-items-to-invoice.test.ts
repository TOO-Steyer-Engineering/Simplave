import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const itemsSrc = readFileSync(
  new URL("../finance-document-items.server.ts", import.meta.url),
  "utf8",
);

describe("copyOrderItemsToInvoice", () => {
  it("exists next to copyOfferItemsToOrder", () => {
    expect(itemsSrc).toContain("export async function copyOfferItemsToOrder");
    expect(itemsSrc).toContain("export async function copyOrderItemsToInvoice");
  });
});
