import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const actions = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../../actions.ts"),
  "utf8",
);

describe("convertLeadToCustomer", () => {
  it("nutzt convertLeadToCustomerRedirectHref und revalidiert Finance-Kunden", () => {
    expect(actions).toContain("convertLeadToCustomerRedirectHref");
    expect(actions).toContain("Routes.finance.customers");
    expect(actions).not.toMatch(/redirect\(`\$\{Routes\.crm\.customer/);
  });
});
