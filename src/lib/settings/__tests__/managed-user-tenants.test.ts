import { describe, expect, it } from "vitest";

import {
  buildTenantAssignmentView,
  pickMembershipRole,
} from "../managed-user-tenants";

describe("pickMembershipRole", () => {
  it("prefers a non-admin member role over admin", () => {
    expect(
      pickMembershipRole([
        { id: "admin", name: "admin" },
        { id: "hr", name: "hr" },
        { id: "it", name: "it/admin" },
      ]),
    ).toEqual({ id: "hr", name: "hr" });
  });

  it("returns null when only admin roles exist", () => {
    expect(
      pickMembershipRole([
        { id: "admin", name: "Administrator" },
        { id: "it", name: "IT/Admin" },
      ]),
    ).toBeNull();
  });
});

describe("buildTenantAssignmentView", () => {
  it("locks the home tenant and only offers tenants the actor can manage", () => {
    const view = buildTenantAssignmentView({
      memberships: [
        { tenantId: "home", tenantName: "Nordbau", isHome: true },
        { tenantId: "other", tenantName: "Südwerk", isHome: false },
      ],
      actorManageableTenants: [
        { tenantId: "home", tenantName: "Nordbau" },
        { tenantId: "other", tenantName: "Südwerk" },
        { tenantId: "extra", tenantName: "Westbau" },
      ],
    });

    expect(view.assigned).toEqual([
      { tenantId: "home", tenantName: "Nordbau", isHome: true, canRevoke: false },
      { tenantId: "other", tenantName: "Südwerk", isHome: false, canRevoke: true },
    ]);
    expect(view.availableToAdd).toEqual([
      { tenantId: "extra", tenantName: "Westbau" },
    ]);
  });

  it("does not allow revoking a tenant the actor cannot manage", () => {
    const view = buildTenantAssignmentView({
      memberships: [{ tenantId: "foreign", tenantName: "Fremd", isHome: false }],
      actorManageableTenants: [{ tenantId: "home", tenantName: "Nordbau" }],
    });

    expect(view.assigned[0]?.canRevoke).toBe(false);
    expect(view.availableToAdd).toEqual([
      { tenantId: "home", tenantName: "Nordbau" },
    ]);
  });
});
