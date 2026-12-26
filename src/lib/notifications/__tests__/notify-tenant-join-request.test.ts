import { beforeEach, describe, expect, it, vi } from "vitest";
import { NOTIFICATION_SOURCE } from "../live-notification-diff";
import { tenantJoinRequestCopy } from "../notify-tenant-join-request";

const insert = vi.fn();
const from = vi.fn();

vi.mock("@/lib/database/server", () => ({
  createServiceRoleClient: vi.fn(async () => ({ from })),
}));

vi.mock("../create-in-app-notifications", () => ({
  createInAppNotifications: vi.fn(async () => 1),
}));

import { createInAppNotifications } from "../create-in-app-notifications";
import {
  notifyTenantJoinDecided,
  notifyTenantJoinRequested,
} from "../notify-tenant-join-request";

describe("tenantJoinRequestCopy", () => {
  it("nutzt APPROVAL für die Anfrage und INFO für die Entscheidung", () => {
    expect(tenantJoinRequestCopy("requested", "Nordbau").category).toBe("APPROVAL");
    expect(tenantJoinRequestCopy("accepted", "Nordbau").category).toBe("INFO");
    expect(tenantJoinRequestCopy("rejected", "Nordbau").category).toBe("INFO");
  });
});

describe("notifyTenantJoinRequested", () => {
  beforeEach(() => {
    insert.mockReset();
    from.mockReset();
    vi.mocked(createInAppNotifications).mockClear();
    from.mockImplementation((table: string) => {
      if (table === "user_roles") {
        return {
          select: () => ({
            eq: async () => ({
              data: [
                { user_id: "admin-1", roles: { name: "admin" } },
                { user_id: "hr-1", roles: { name: "hr" } },
              ],
            }),
          }),
        };
      }
      return {};
    });
  });

  it("schreibt APPROVAL an Ziel-Admins mit joinTenant-Link", async () => {
    await notifyTenantJoinRequested({
      tenantId: "t-b",
      tenantName: "Musterbau Test",
      requestId: "3882caf8-2407-4119-b0cb-5f695dc69822",
      actorUserId: "max",
    });
    expect(createInAppNotifications).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tenantId: "t-b",
        userIds: ["admin-1"],
        category: "APPROVAL",
        sourceType: NOTIFICATION_SOURCE.TENANT_JOIN_REQUEST,
        sourceId: "3882caf8-2407-4119-b0cb-5f695dc69822",
        link: "/settings/company/tenants?joinTenant=t-b",
      }),
    );
  });
});

describe("notifyTenantJoinDecided", () => {
  beforeEach(() => {
    vi.mocked(createInAppNotifications).mockClear();
    from.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "req",
                  tenant_id: "t-home",
                  active_tenant_id: "t-active",
                },
              }),
            }),
          }),
        };
      }
      return {};
    });
  });

  it("schreibt INFO auf den aktiven Mandanten des Antragstellers", async () => {
    await notifyTenantJoinDecided({
      requesterId: "req",
      tenantName: "Musterbau Test",
      requestId: "3882caf8-2407-4119-b0cb-5f695dc69822",
      accepted: true,
    });
    expect(createInAppNotifications).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tenantId: "t-active",
        userIds: ["req"],
        category: "INFO",
        sourceType: NOTIFICATION_SOURCE.TENANT_JOIN_REQUEST,
        link: "/settings/company/tenants",
      }),
    );
  });
});
