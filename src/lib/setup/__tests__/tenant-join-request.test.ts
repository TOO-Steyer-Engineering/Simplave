import { describe, expect, it, vi } from "vitest";
import { Routes } from "@/lib/routes";
import {
  JOIN_TENANT_QUERY,
  joinRequestSettingsHref,
  mapJoinRpcError,
  parseJoinTenantQuery,
  pickJoinAcceptRole,
  shouldPromptSwitchToJoinTenant,
} from "../tenant-join-request";
import {
  acceptTenantJoinRequest,
  listInstallTenantsForJoin,
  requestTenantJoin,
} from "../tenant-join-request.server";

describe("join tenant query", () => {
  it("baut den Settings-Link mit joinTenant", () => {
    expect(joinRequestSettingsHref("1cb7400a-db25-4404-991b-a54ce6e55541")).toBe(
      `${Routes.settings.company.tenants}?${JOIN_TENANT_QUERY}=1cb7400a-db25-4404-991b-a54ce6e55541`,
    );
  });

  it("akzeptiert nur UUID und zeigt Switch-Hinweis bei anderem aktiven Mandanten", () => {
    expect(parseJoinTenantQuery("nope")).toBeNull();
    expect(parseJoinTenantQuery("1cb7400a-db25-4404-991b-a54ce6e55541")).toBe(
      "1cb7400a-db25-4404-991b-a54ce6e55541",
    );
    expect(
      shouldPromptSwitchToJoinTenant(
        "8257a181-162c-422e-85c5-d8fd2beec55e",
        "1cb7400a-db25-4404-991b-a54ce6e55541",
      ),
    ).toBe(true);
    expect(
      shouldPromptSwitchToJoinTenant(
        "1cb7400a-db25-4404-991b-a54ce6e55541",
        "1cb7400a-db25-4404-991b-a54ce6e55541",
      ),
    ).toBe(false);
  });
});

describe("pickJoinAcceptRole", () => {
  it("nimmt Nicht-Admin, sonst die erste Rolle inkl. Admin", () => {
    expect(
      pickJoinAcceptRole([
        { id: "a", name: "admin" },
        { id: "h", name: "hr" },
      ]),
    ).toEqual({ id: "h", name: "hr" });
    expect(pickJoinAcceptRole([{ id: "a", name: "admin" }])).toEqual({
      id: "a",
      name: "admin",
    });
    expect(pickJoinAcceptRole([])).toBeNull();
  });
});

describe("mapJoinRpcError", () => {
  it("reicht bekannte Codes durch", () => {
    expect(mapJoinRpcError("already_member")).toBe("already_member");
    expect(mapJoinRpcError("already_decided")).toBe("already_decided");
    expect(mapJoinRpcError("role_not_found")).toBe("role_not_found");
    expect(mapJoinRpcError("boom")).toBe("unknown_error");
  });
});

function rpcClient(impl: (name: string, args?: unknown) => Promise<{ data: unknown; error: { message: string } | null }>) {
  return {
    rpc: vi.fn(impl),
  };
}

describe("tenant-join-request.server", () => {
  it("mappt list_install_tenants_for_join", async () => {
    const client = rpcClient(async () => ({
      data: [
        {
          tenant_id: "t-b",
          tenant_name: "Musterbau Test",
          is_member: false,
          has_pending_request: true,
          pending_request_id: "req-1",
        },
      ],
      error: null,
    }));
    const rows = await listInstallTenantsForJoin(client as never);
    expect(rows).toEqual([
      {
        tenantId: "t-b",
        tenantName: "Musterbau Test",
        isMember: false,
        hasPendingRequest: true,
        pendingRequestId: "req-1",
      },
    ]);
  });

  it("wirft gemappten Code bei request_tenant_join", async () => {
    const client = rpcClient(async () => ({
      data: null,
      error: { message: "already_member" },
    }));
    await expect(requestTenantJoin("t-b", client as never)).rejects.toThrow("already_member");
  });

  it("ruft accept mit request- und Rollen-ID auf", async () => {
    const client = rpcClient(async () => ({ data: "req-1", error: null }));
    await expect(acceptTenantJoinRequest("req-1", "role-hr", client as never)).resolves.toBe(
      "req-1",
    );
    expect(client.rpc).toHaveBeenCalledWith("accept_tenant_join_request", {
      p_request_id: "req-1",
      p_role_id: "role-hr",
    });
  });
});
