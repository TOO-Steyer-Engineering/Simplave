import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const profileUpdateEqTenant = vi.fn();
  const profileUpdateEqId = vi.fn(() => ({ eq: profileUpdateEqTenant }));
  const profileUpdate = vi.fn(() => ({ eq: profileUpdateEqId }));
  const from = vi.fn((_table?: string): Record<string, unknown> => ({
    update: profileUpdate,
  }));
  const updateUserById = vi.fn();
  const listFactors = vi.fn();
  const deleteFactor = vi.fn();
  const rpc = vi.fn();
  const storageUpload = vi.fn();
  const getPublicUrl = vi.fn();
  const storageFrom = vi.fn(() => ({
    upload: storageUpload,
    getPublicUrl,
  }));
  const service = {
    auth: { admin: { updateUserById, mfa: { listFactors, deleteFactor } } },
    from,
    rpc,
    storage: { from: storageFrom },
  };
  return {
    deleteFactor,
    from,
    getPublicUrl,
    listFactors,
    profileUpdate,
    profileUpdateEqId,
    profileUpdateEqTenant,
    requireManagedUserTarget: vi.fn(),
    rpc,
    service,
    storageFrom,
    storageUpload,
    updateUserById,
    writeManagedUserAudit: vi.fn(),
  };
});

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/database/server", () => ({
  createClient: vi.fn(),
  createServiceRoleClient: vi.fn(),
}));
vi.mock("@/lib/permissions/requirePermission", () => ({
  requireRolesManage: vi.fn(),
}));
vi.mock("@/lib/server/sessionTenant", () => ({
  getSessionTenantId: vi.fn(),
}));
vi.mock("@/lib/settings/invite-managed-user.server", () => ({
  inviteManagedUser: vi.fn(),
}));
vi.mock("@/lib/settings/managed-user-admin.server", () => ({
  requireManagedUserAdminContext: vi.fn(),
  requireManagedUserTarget: mocks.requireManagedUserTarget,
  // Wie im Original: Ziel laden, dann Heimatfirma prüfen.
  requireManagedUserAccountOwner: async (userId: string) => {
    const context = await mocks.requireManagedUserTarget(userId);
    if (context.profile.tenant_id !== context.tenantId) {
      throw new Error("managed_user_foreign_account");
    }
    return context;
  },
}));
vi.mock("@/lib/settings/managed-user-audit.server", () => ({
  writeManagedUserAudit: mocks.writeManagedUserAudit,
}));

import {
  grantUserTenant,
  inviteManagedUserAction,
  resetManagedUserMfa,
  revokeUserTenant,
  updateManagedUserEmail,
  updateManagedUserProfile,
  uploadManagedUserAvatar,
} from "../actions";
import { inviteManagedUser } from "@/lib/settings/invite-managed-user.server";

describe("managed-user actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.profileUpdateEqTenant.mockResolvedValue({ error: null });
    mocks.requireManagedUserTarget.mockResolvedValue({
      actorUserId: "actor",
      tenantId: "tenant-1",
      profile: {
        id: "u1",
        tenant_id: "tenant-1",
        email: "old@example.test",
        display_name: "Old Name",
        is_active: true,
        avatar_url: null,
      },
      service: mocks.service,
      supabase: {},
    });
    mocks.updateUserById.mockResolvedValue({ data: { user: {} }, error: null });
    mocks.listFactors.mockResolvedValue({
      data: {
        factors: [{ id: "factor-1", status: "verified", factor_type: "totp" }],
      },
      error: null,
    });
    mocks.deleteFactor.mockResolvedValue({ data: { id: "factor-1" }, error: null });
    mocks.rpc.mockResolvedValue({ error: null });
    mocks.writeManagedUserAudit.mockResolvedValue(undefined);
    mocks.storageUpload.mockResolvedValue({ error: null });
    mocks.getPublicUrl.mockReturnValue({
      data: {
        publicUrl:
          "https://example.test/storage/v1/object/public/user-avatars/u1/avatar.png",
      },
    });
  });

  it("does not update a target outside the current tenant", async () => {
    mocks.requireManagedUserTarget.mockRejectedValue(
      new Error("managed_user_not_found"),
    );

    await expect(
      updateManagedUserProfile("foreign", { displayName: "X" }),
    ).resolves.toMatchObject({
      status: "error",
      code: "managed_user_not_found",
    });
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("refuses account-wide changes for a guest from another company (B-13)", async () => {
    mocks.requireManagedUserTarget.mockResolvedValue({
      actorUserId: "actor",
      tenantId: "tenant-1",
      profile: {
        id: "guest",
        tenant_id: "tenant-2",
        email: "guest@other.test",
        display_name: "Guest",
        is_active: true,
        avatar_url: null,
      },
      service: mocks.service,
      supabase: {},
    });

    await expect(resetManagedUserMfa("guest")).resolves.toMatchObject({
      status: "error",
      code: "managed_user_foreign_account",
    });
    await expect(
      updateManagedUserEmail("guest", "attacker@evil.test"),
    ).resolves.toMatchObject({ status: "error", code: "managed_user_foreign_account" });
    await expect(
      updateManagedUserProfile("guest", { displayName: "X" }),
    ).resolves.toMatchObject({ status: "error", code: "managed_user_foreign_account" });
    expect(mocks.updateUserById).not.toHaveBeenCalled();
    expect(mocks.deleteFactor).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("returns changed_audit_failed after a successful auth change", async () => {
    mocks.writeManagedUserAudit.mockRejectedValue(new Error("audit"));

    await expect(
      updateManagedUserEmail("u1", "new@example.test"),
    ).resolves.toMatchObject({
      status: "changed_audit_failed",
      code: "audit_failed",
    });
    expect(mocks.updateUserById).toHaveBeenCalledWith("u1", {
      email: "new@example.test",
    });
  });

  it("deletes MFA factors and revokes sessions for another user", async () => {
    await expect(resetManagedUserMfa("u1")).resolves.toMatchObject({ status: "ok" });

    expect(mocks.listFactors).toHaveBeenCalledWith({ userId: "u1" });
    expect(mocks.deleteFactor).toHaveBeenCalledWith({ id: "factor-1", userId: "u1" });
    expect(mocks.rpc).toHaveBeenCalledWith("revoke_auth_user_sessions", {
      p_user_id: "u1",
    });
    expect(mocks.writeManagedUserAudit).toHaveBeenCalledWith(
      mocks.service,
      expect.objectContaining({
        action: "managed_user.mfa_reset",
        targetUserId: "u1",
        changes: expect.objectContaining({ sessionsRevoked: true, factorCount: 1 }),
      }),
    );
  });

  it("deletes MFA factors without revoking sessions for the acting account", async () => {
    mocks.requireManagedUserTarget.mockResolvedValue({
      actorUserId: "u1",
      tenantId: "tenant-1",
      profile: {
        id: "u1",
        tenant_id: "tenant-1",
        email: "self@example.test",
        display_name: "Self",
        is_active: true,
        avatar_url: null,
      },
      service: mocks.service,
      supabase: {},
    });

    await expect(resetManagedUserMfa("u1")).resolves.toMatchObject({ status: "ok" });

    expect(mocks.deleteFactor).toHaveBeenCalledWith({ id: "factor-1", userId: "u1" });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.writeManagedUserAudit).toHaveBeenCalledWith(
      mocks.service,
      expect.objectContaining({
        changes: expect.objectContaining({ sessionsRevoked: false }),
      }),
    );
  });

  it("uploads the avatar into the target user's storage folder and updates the profile", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "photo.png", { type: "image/png" });
    const formData = new FormData();
    formData.append("avatar", file);

    await expect(uploadManagedUserAvatar("u1", formData)).resolves.toMatchObject({
      status: "ok",
    });

    expect(mocks.storageFrom).toHaveBeenCalledWith("user-avatars");
    expect(mocks.storageUpload).toHaveBeenCalledWith(
      "u1/avatar.png",
      file,
      { contentType: "image/png", upsert: true },
    );
    expect(mocks.profileUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        avatar_url: "/storage/v1/object/public/user-avatars/u1/avatar.png",
      }),
    );
    expect(mocks.writeManagedUserAudit).toHaveBeenCalledWith(
      mocks.service,
      expect.objectContaining({
        action: "managed_user.avatar_updated",
        targetUserId: "u1",
      }),
    );
  });

  it("rejects an invalid avatar file type without uploading", async () => {
    const file = new File(["<svg />"], "photo.svg", { type: "image/svg+xml" });
    const formData = new FormData();
    formData.append("avatar", file);

    await expect(uploadManagedUserAvatar("u1", formData)).resolves.toMatchObject({
      status: "error",
      code: "avatar_invalid_file_type",
    });
    expect(mocks.storageUpload).not.toHaveBeenCalled();
    expect(mocks.profileUpdate).not.toHaveBeenCalled();
  });

  it("does not upload an avatar for a user outside the current tenant", async () => {
    mocks.requireManagedUserTarget.mockRejectedValue(new Error("managed_user_not_found"));
    const file = new File([new Uint8Array([1])], "photo.png", { type: "image/png" });
    const formData = new FormData();
    formData.append("avatar", file);

    await expect(uploadManagedUserAvatar("foreign", formData)).resolves.toMatchObject({
      status: "error",
      code: "managed_user_not_found",
    });
    expect(mocks.storageUpload).not.toHaveBeenCalled();
  });

  it("returns mfa_not_enrolled when the target has no factors", async () => {
    mocks.listFactors.mockResolvedValue({ data: { factors: [] }, error: null });

    await expect(resetManagedUserMfa("u1")).resolves.toMatchObject({
      status: "error",
      code: "mfa_not_enrolled",
    });
    expect(mocks.deleteFactor).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

type QueryResult = { data: unknown; error: unknown };

function createChain(result: QueryResult) {
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  chain.select = vi.fn(self);
  chain.eq = vi.fn(self);
  chain.in = vi.fn(self);
  chain.limit = vi.fn(self);
  chain.insert = vi.fn(async () => result);
  chain.delete = vi.fn(self);
  chain.update = vi.fn(self);
  chain.maybeSingle = vi.fn(async () => result);
  chain.then = (resolve: (value: QueryResult) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return chain;
}

describe("managed-user tenant membership actions", () => {
  const inserted: unknown[] = [];
  const deleted: Array<Record<string, unknown>> = [];

  beforeEach(() => {
    inserted.length = 0;
    deleted.length = 0;
    mocks.requireManagedUserTarget.mockResolvedValue({
      actorUserId: "actor",
      tenantId: "tenant-1",
      profile: {
        id: "u1",
        tenant_id: "tenant-1",
        email: "anna@example.test",
        display_name: "Anna",
        is_active: true,
        avatar_url: null,
      },
      service: mocks.service,
      supabase: {},
    });
    mocks.writeManagedUserAudit.mockResolvedValue(undefined);

    mocks.from.mockImplementation((table?: string) => {
      if (table === "tenants") {
        return createChain({ data: { id: "tenant-2", name: "Westbau" }, error: null });
      }
      if (table === "permissions") {
        return createChain({ data: { id: "perm-roles-manage" }, error: null });
      }
      if (table === "user_roles") {
        const chain = createChain({ data: [{ role_id: "admin-2" }], error: null });
        chain.maybeSingle = vi.fn(async () => ({ data: null, error: null }));
        chain.insert = vi.fn(async (row: unknown) => {
          inserted.push(row);
          return { data: row, error: null };
        });
        chain.delete = vi.fn(() => {
          const filters: Record<string, unknown> = {};
          const deletedChain: Record<string, unknown> = {};
          deletedChain.eq = vi.fn((column: string, value: unknown) => {
            filters[column] = value;
            return deletedChain;
          });
          deletedChain.then = (
            resolve: (value: QueryResult) => unknown,
            reject?: (reason: unknown) => unknown,
          ) => {
            deleted.push({ ...filters });
            return Promise.resolve({ data: null, error: null }).then(resolve, reject);
          };
          return deletedChain;
        });
        return chain;
      }
      if (table === "role_permissions") {
        return createChain({ data: [{ role_id: "admin-2" }], error: null });
      }
      if (table === "roles") {
        return createChain({
          data: [
            { id: "admin-2", name: "admin" },
            { id: "hr-2", name: "hr" },
          ],
          error: null,
        });
      }
      if (table === "profiles") {
        const chain = createChain({ data: null, error: null });
        chain.update = vi.fn(() => chain);
        return chain;
      }
      return createChain({ data: null, error: null });
    });
  });

  it("grants membership with a non-admin role in the target tenant", async () => {
    await expect(grantUserTenant("u1", "tenant-2")).resolves.toMatchObject({ status: "ok" });
    expect(inserted).toEqual([
      { tenant_id: "tenant-2", user_id: "u1", role_id: "hr-2" },
    ]);
    expect(mocks.writeManagedUserAudit).toHaveBeenCalledWith(
      mocks.service,
      expect.objectContaining({
        action: "managed_user.tenant_granted",
        targetUserId: "u1",
        changes: expect.objectContaining({ tenantId: "tenant-2" }),
      }),
    );
  });

  it("rejects granting a tenant the actor cannot administer", async () => {
    mocks.from.mockImplementation((table?: string) => {
      if (table === "tenants") {
        return createChain({ data: { id: "tenant-9", name: "Fremd" }, error: null });
      }
      if (table === "permissions") {
        return createChain({ data: { id: "perm-roles-manage" }, error: null });
      }
      if (table === "user_roles") {
        return createChain({ data: [], error: null });
      }
      if (table === "role_permissions") {
        return createChain({ data: [], error: null });
      }
      return createChain({ data: null, error: null });
    });
    await expect(grantUserTenant("u1", "tenant-9")).resolves.toMatchObject({
      status: "error",
      code: "tenant_not_assignable",
    });
    expect(inserted).toEqual([]);
  });

  it("refuses to revoke the home tenant", async () => {
    await expect(revokeUserTenant("u1", "tenant-1")).resolves.toMatchObject({
      status: "error",
      code: "tenant_home_protected",
    });
  });

  it("revokes extra-tenant memberships for the user", async () => {
    await expect(revokeUserTenant("u1", "tenant-2")).resolves.toMatchObject({ status: "ok" });
    expect(deleted.some((filters) => filters.tenant_id === "tenant-2" && filters.user_id === "u1")).toBe(
      true,
    );
    expect(mocks.writeManagedUserAudit).toHaveBeenCalledWith(
      mocks.service,
      expect.objectContaining({
        action: "managed_user.tenant_revoked",
        targetUserId: "u1",
      }),
    );
  });

  it("maps inviteManagedUser into an access-page action result", async () => {
    vi.mocked(inviteManagedUser).mockResolvedValue({
      status: "ok",
      userId: "new-user",
      recoveryLink: "https://example.test/invite",
      attachedExisting: false,
    });

    await expect(
      inviteManagedUserAction({
        displayName: "Vendor",
        email: "v@example.test",
        roleIds: ["admin"],
      }),
    ).resolves.toMatchObject({
      status: "ok",
      userId: "new-user",
      recoveryLink: "https://example.test/invite",
    });
  });
});
