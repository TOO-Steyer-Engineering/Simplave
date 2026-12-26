import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const from = vi.fn();
  const createUser = vi.fn();
  const generateLink = vi.fn();
  const requireContext = vi.fn();
  const findAuth = vi.fn();
  const resolveRedirect = vi.fn();
  const audit = vi.fn();
  const service = {
    auth: { admin: { createUser, generateLink } },
    from,
  };
  return {
    audit,
    createUser,
    findAuth,
    from,
    generateLink,
    requireContext,
    resolveRedirect,
    service,
  };
});

vi.mock("@/lib/settings/managed-user-admin.server", () => ({
  requireManagedUserAdminContext: mocks.requireContext,
}));
vi.mock("@/lib/auth/find-auth-user-by-email.server", () => ({
  findAuthUserByEmail: mocks.findAuth,
}));
vi.mock("@/lib/auth/recovery-redirect.server", () => ({
  resolveRecoveryRedirectTo: mocks.resolveRedirect,
}));
vi.mock("@/lib/settings/managed-user-audit.server", () => ({
  writeManagedUserAudit: mocks.audit,
}));

import { inviteManagedUser } from "../invite-managed-user.server";

class FakeQuery {
  constructor(private result: { data: unknown; error: unknown }) {}
  select() {
    return this;
  }
  eq() {
    return this;
  }
  limit() {
    return this;
  }
  maybeSingle() {
    return Promise.resolve(this.result);
  }
  insert() {
    return Promise.resolve(this.result);
  }
  upsert() {
    return Promise.resolve(this.result);
  }
  then(
    onfulfilled: (value: { data: unknown; error: unknown }) => unknown,
    onrejected?: (reason: unknown) => unknown,
  ) {
    return Promise.resolve(this.result).then(onfulfilled, onrejected);
  }
}

describe("inviteManagedUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireContext.mockResolvedValue({
      actorUserId: "actor-1",
      tenantId: "tenant-1",
      service: mocks.service,
    });
    mocks.from.mockImplementation((table: string) => {
      if (table === "roles") {
        return new FakeQuery({ data: [{ id: "admin" }], error: null });
      }
      return new FakeQuery({ data: null, error: null });
    });
    mocks.findAuth.mockResolvedValue({ user: null, error: null });
    mocks.createUser.mockResolvedValue({
      data: { user: { id: "new-user" } },
      error: null,
    });
    mocks.resolveRedirect.mockResolvedValue(
      "https://simplave.example.com/auth/reset-password",
    );
    mocks.generateLink.mockResolvedValue({
      data: { properties: { hashed_token: "tok_abc", action_link: null } },
      error: null,
    });
    mocks.audit.mockResolvedValue(undefined);
  });

  it("creates an auth user, profile, roles and shareable invite link", async () => {
    const result = await inviteManagedUser({
      displayName: "External Admin",
      email: "admin@vendor.test",
      roleIds: ["admin"],
    });

    expect(result).toEqual({
      status: "ok",
      userId: "new-user",
      recoveryLink:
        "https://simplave.example.com/auth/reset-password?token_hash=tok_abc&type=recovery",
      attachedExisting: false,
    });
    expect(mocks.createUser).toHaveBeenCalledWith({
      email: "admin@vendor.test",
      email_confirm: true,
      user_metadata: { display_name: "External Admin" },
    });
    expect(mocks.audit).toHaveBeenCalledWith(
      mocks.service,
      expect.objectContaining({
        action: "managed_user.invited",
        targetUserId: "new-user",
      }),
    );
  });

  it("attaches an existing account from another tenant without a new invite link", async () => {
    mocks.findAuth.mockResolvedValue({
      user: { id: "existing-user" },
      error: null,
    });
    mocks.from.mockImplementation((table: string) => {
      if (table === "roles") {
        return new FakeQuery({ data: [{ id: "admin" }], error: null });
      }
      if (table === "profiles") {
        return new FakeQuery({
          data: { id: "existing-user", tenant_id: "tenant-other" },
          error: null,
        });
      }
      return new FakeQuery({ data: null, error: null });
    });

    const result = await inviteManagedUser({
      displayName: "Vendor Admin",
      email: "admin@vendor.test",
      roleIds: ["admin"],
    });

    expect(result).toEqual({
      status: "ok",
      userId: "existing-user",
      recoveryLink: undefined,
      attachedExisting: true,
    });
    expect(mocks.createUser).not.toHaveBeenCalled();
    expect(mocks.generateLink).not.toHaveBeenCalled();
    expect(mocks.audit).toHaveBeenCalledWith(
      mocks.service,
      expect.objectContaining({ action: "managed_user.invited_existing" }),
    );
  });

  it("rejects an email that already belongs to this tenant", async () => {
    mocks.findAuth.mockResolvedValue({
      user: { id: "existing-user" },
      error: null,
    });
    mocks.from.mockImplementation((table: string) => {
      if (table === "roles") {
        return new FakeQuery({ data: [{ id: "admin" }], error: null });
      }
      if (table === "profiles") {
        return new FakeQuery({
          data: { id: "existing-user", tenant_id: "tenant-1" },
          error: null,
        });
      }
      return new FakeQuery({ data: null, error: null });
    });

    await expect(
      inviteManagedUser({
        displayName: "Dup",
        email: "dup@example.test",
        roleIds: ["admin"],
      }),
    ).resolves.toEqual({ status: "error", code: "email_already_in_use" });
  });

  it("requires at least one valid tenant role", async () => {
    await expect(
      inviteManagedUser({
        displayName: "No Role",
        email: "norole@example.test",
        roleIds: [],
      }),
    ).resolves.toEqual({ status: "error", code: "role_required" });

    await expect(
      inviteManagedUser({
        displayName: "Bad Role",
        email: "badrole@example.test",
        roleIds: ["missing"],
      }),
    ).resolves.toEqual({ status: "error", code: "role_not_found" });
  });
});
