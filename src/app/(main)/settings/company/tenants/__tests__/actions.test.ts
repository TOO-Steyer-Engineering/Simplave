import { beforeEach, describe, expect, it, vi } from "vitest";

const requestTenantJoin = vi.fn();
const notifyTenantJoinRequested = vi.fn();

const tenantsMaybeSingle = vi.fn();
const serviceFrom = vi.fn(() => ({
  select: vi.fn(() => ({
    eq: vi.fn(() => ({
      maybeSingle: tenantsMaybeSingle,
    })),
  })),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("@/lib/database/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "max" } } }) },
  })),
  createServiceRoleClient: vi.fn(async () => ({
    from: serviceFrom,
  })),
}));
vi.mock("@/lib/setup/tenant-join-request.server", () => ({
  requestTenantJoin: (...args: unknown[]) => requestTenantJoin(...args),
  cancelTenantJoinRequest: vi.fn(),
  acceptTenantJoinRequest: vi.fn(),
  rejectTenantJoinRequest: vi.fn(),
}));
vi.mock("@/lib/notifications/notify-tenant-join-request", () => ({
  notifyTenantJoinRequested: (...args: unknown[]) => notifyTenantJoinRequested(...args),
  notifyTenantJoinDecided: vi.fn(),
}));

import { requestTenantJoinAction } from "../actions";

describe("requestTenantJoinAction", () => {
  beforeEach(() => {
    requestTenantJoin.mockReset().mockResolvedValue("req-1");
    notifyTenantJoinRequested.mockReset().mockResolvedValue(undefined);
    tenantsMaybeSingle.mockReset().mockResolvedValue({
      data: { name: "Musterbau Test" },
    });
    serviceFrom.mockClear();
  });

  it("fragt an, benachrichtigt und redirected", async () => {
    const form = new FormData();
    form.set("tenantId", "t-b");
    await expect(requestTenantJoinAction(form)).rejects.toThrow(
      "REDIRECT:/settings/company/tenants?ok=requested",
    );
    expect(requestTenantJoin).toHaveBeenCalled();
    expect(serviceFrom).toHaveBeenCalledWith("tenants");
    expect(notifyTenantJoinRequested).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: "t-b",
        tenantName: "Musterbau Test",
        requestId: "req-1",
        actorUserId: "max",
      }),
    );
  });
});
