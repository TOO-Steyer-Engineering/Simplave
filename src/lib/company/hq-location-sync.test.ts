import { describe, expect, it } from "vitest";
import { resolveHqDisplayName } from "./hq-location-sync";

describe("DCL-03: resolveHqDisplayName (HQ-Name Single Source)", () => {
  it("prefers tenant_settings legal_name", () => {
    expect(resolveHqDisplayName("Acme GmbH", "Old Tenant", "Form")).toBe("Acme GmbH");
  });

  it("falls back to tenant name", () => {
    expect(resolveHqDisplayName(null, "Tenant Co", "Form")).toBe("Tenant Co");
  });

  it("falls back to form name then default", () => {
    expect(resolveHqDisplayName("", "   ", "Branch label")).toBe("Branch label");
    expect(resolveHqDisplayName(undefined, undefined, "   ")).toBe("Hauptsitz");
  });
});
