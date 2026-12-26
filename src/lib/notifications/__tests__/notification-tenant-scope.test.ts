import { describe, expect, it } from "vitest";
import type { TenantSwitcherTenant } from "@/app/(main)/TenantSwitcher";
import {
  activeTenantId,
  hasMultipleTenants,
  notificationBellAriaKind,
  resolveTenantName,
  shouldApplyCurrentTenantEq,
  visibleIdsForBulk,
} from "../notification-tenant-scope";

function tenant(
  tenantId: string,
  tenantName: string,
  flags: { isActive?: boolean; isDefault?: boolean } = {},
): TenantSwitcherTenant {
  return {
    tenantId,
    tenantName,
    isActive: flags.isActive ?? false,
    isDefault: flags.isDefault ?? false,
  };
}

describe("notification-tenant-scope", () => {
  it("behandelt einen Mandanten als nicht-multi", () => {
    const tenants = [tenant("a", "Nordbau", { isActive: true })];
    expect(hasMultipleTenants(tenants)).toBe(false);
    expect(activeTenantId(tenants)).toBe("a");
  });

  it("erkennt mehrere Mandanten", () => {
    const tenants = [
      tenant("a", "Nordbau", { isActive: true }),
      tenant("b", "Südwerk"),
    ];
    expect(hasMultipleTenants(tenants)).toBe(true);
  });

  it("dedupliziert doppelte tenantIds und ODER-verknüpft isActive", () => {
    const tenants = [
      tenant("a", "Nordbau"),
      tenant("a", "Nordbau", { isActive: true }),
      tenant("b", "Südwerk"),
    ];
    expect(hasMultipleTenants(tenants)).toBe(true);
    expect(activeTenantId(tenants)).toBe("a");
  });

  it("eq nur bei Scope current und gesetzter Id", () => {
    expect(shouldApplyCurrentTenantEq("current", "a")).toBe(true);
    expect(shouldApplyCurrentTenantEq("all", "a")).toBe(false);
    expect(shouldApplyCurrentTenantEq("current", null)).toBe(false);
    expect(shouldApplyCurrentTenantEq("current", "")).toBe(false);
  });

  it("visibleIdsForBulk nur über die übergebene Liste", () => {
    expect(visibleIdsForBulk([{ id: "1" }, { id: "2" }])).toEqual(["1", "2"]);
    expect(visibleIdsForBulk([])).toEqual([]);
  });

  it("resolveTenantName: Treffer oder null", () => {
    const tenants = [tenant("a", "Nordbau", { isActive: true })];
    expect(resolveTenantName("a", tenants)).toBe("Nordbau");
    expect(resolveTenantName("missing", tenants)).toBeNull();
  });

  it("notificationBellAriaKind: none / total / totalAndOther", () => {
    expect(notificationBellAriaKind(0, 0)).toBe("none");
    expect(notificationBellAriaKind(0, 2)).toBe("none");
    expect(notificationBellAriaKind(4, 0)).toBe("total");
    expect(notificationBellAriaKind(4, 2)).toBe("totalAndOther");
  });
});
