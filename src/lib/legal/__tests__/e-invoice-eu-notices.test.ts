import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { E_INVOICE_EU_THIRD_PARTY_NOTICES } from "../e-invoice-eu-notices";

const ALLOWED_LICENSES = new Set(["WTFPL", "MIT", "Apache-2.0", "0BSD"]);

describe("e-invoice-eu third-party notices", () => {
  it("lists the core library and its direct runtime dependencies", () => {
    const names = E_INVOICE_EU_THIRD_PARTY_NOTICES.map((n) => n.package_name);
    expect(names).toContain("@e-invoice-eu/core");
    expect(names).toContain("@cantoo/pdf-lib");
    expect(names).toContain("xmlbuilder2");
    expect(names).toContain("ajv");
    expect(names).toContain("jsonpath-plus");
    expect(names).toContain("tmp-promise");
    expect(names).toContain("@e965/xlsx");
    expect(names).toContain("@esgettext/runtime");
  });

  it("only declares permissive licenses suitable for proprietary sales software", () => {
    for (const notice of E_INVOICE_EU_THIRD_PARTY_NOTICES) {
      expect(ALLOWED_LICENSES.has(notice.license_name), notice.package_name).toBe(true);
    }
  });

  it("is mirrored in the schema migration", () => {
    const sql = readFileSync(
      path.join(process.cwd(), "database/migrations/20260906120000_e_invoice_eu_notices_and_en16931_fields.sql"),
      "utf8",
    );
    for (const notice of E_INVOICE_EU_THIRD_PARTY_NOTICES) {
      expect(sql).toContain(notice.package_name);
      expect(sql).toContain(notice.license_name);
    }
  });
});
