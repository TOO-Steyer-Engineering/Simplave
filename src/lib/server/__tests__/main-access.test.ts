import { describe, it, expect } from "vitest";
import { hasAnyNormalizedRole, normalizeTenantRoleName } from "../main-access";

describe("main-access role matching", () => {
  it("normalizes casing and spacing", () => {
    expect(normalizeTenantRoleName("  Admin  ")).toBe("admin");
    expect(normalizeTenantRoleName("IT/Admin")).toBe("it/admin");
  });

  it("matches Admin to admin in allowed list", () => {
    expect(hasAnyNormalizedRole(["Admin"], ["admin"])).toBe(true);
    expect(hasAnyNormalizedRole(["ADMIN"], ["admin"])).toBe(true);
  });

  it("matches IT/Admin to it_admin via flat compare", () => {
    expect(hasAnyNormalizedRole(["IT/Admin"], ["it_admin"])).toBe(true);
  });
});
