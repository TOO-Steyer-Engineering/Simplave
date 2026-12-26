import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../atlas-capability-catalog.ts"),
  "utf8",
);

describe("atlas crm-customers", () => {
  it("schickt auf Partner-Kunden statt CRM-Kundenakte", () => {
    expect(source).toContain("id: \"crm-customers\"");
    expect(source).toContain("Routes.finance.customers");
    expect(source).toMatch(/Partner → Kunden/);
    expect(source).not.toMatch(/CRM-Kundenakte ist in der Sidebar ausgeblendet/);
  });
});
