import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  sanitizeManagedUserAuditChanges,
  writeManagedUserAudit,
} from "../managed-user-audit.server";

function createAuditServiceMock(
  error: { code?: string; message: string } | null = null,
) {
  const insert = vi.fn(async (_payload: Record<string, unknown>) => ({ error }));
  const from = vi.fn((_table: string) => ({ insert }));

  return {
    service: { from } as unknown as SupabaseClient,
    from,
    insert,
  };
}

describe("managed-user audit sanitizing", () => {
  it("removes secrets recursively", () => {
    expect(
      sanitizeManagedUserAuditChanges({
        email: "a@example.test",
        password: "secret",
        nested: { access_token: "token", status: "suspended" },
      }),
    ).toEqual({
      email: "a@example.test",
      nested: { status: "suspended" },
    });
  });

  it("removes secrets from objects nested in arrays", () => {
    expect(
      sanitizeManagedUserAuditChanges({
        attempts: [
          { password: "secret", outcome: "failed" },
          ["kept", { refresh_token: "secret", outcome: "passed" }],
        ],
      }),
    ).toEqual({
      attempts: [
        { outcome: "failed" },
        ["kept", { outcome: "passed" }],
      ],
    });
  });

  it("matches secret keys case-insensitively", () => {
    expect(
      sanitizeManagedUserAuditChanges({
        PASSWORD: "secret",
        Access_Token: "secret",
        safe: "kept",
      }),
    ).toEqual({ safe: "kept" });
  });

  it("removes every defined secret key", () => {
    expect(
      sanitizeManagedUserAuditChanges({
        password: "secret",
        token: "secret",
        access_token: "secret",
        refresh_token: "secret",
        recovery_token: "secret",
        service_role_key: "secret",
        status: "active",
      }),
    ).toEqual({ status: "active" });
  });

  it("sanitizes enumerable properties on class instances", () => {
    class SerializableAttempt {
      password = "secret";
      status = "failed";
    }

    expect(
      sanitizeManagedUserAuditChanges({
        attempt: new SerializableAttempt(),
      }),
    ).toEqual({
      attempt: { status: "failed" },
    });
  });

  it("preserves dates as ISO strings", () => {
    expect(
      sanitizeManagedUserAuditChanges({
        occurredAt: new Date("2026-07-20T12:34:56.000Z"),
      }),
    ).toEqual({
      occurredAt: "2026-07-20T12:34:56.000Z",
    });
  });
});

describe("managed-user audit writing", () => {
  it("writes a sanitized managed-user payload", async () => {
    const { service, from, insert } = createAuditServiceMock();

    await writeManagedUserAudit(service, {
      tenantId: "tenant-1",
      actorUserId: "actor-1",
      targetUserId: "target-1",
      action: "managed_user.updated",
      changes: {
        attempts: [{ password: "secret", status: "failed" }],
      },
    });

    expect(from).toHaveBeenCalledWith("audit_log");
    expect(insert).toHaveBeenCalledWith({
      tenant_id: "tenant-1",
      actor_user_id: "actor-1",
      action: "managed_user.updated",
      entity_key: "managed_user",
      entity_id: "target-1",
      changes: {
        attempts: [{ status: "failed" }],
      },
    });
  });

  it("throws only the stable database error code", async () => {
    const { service } = createAuditServiceMock({
      code: "42501",
      message: "sensitive database details",
    });

    const error = await writeManagedUserAudit(service, {
      tenantId: "tenant-1",
      actorUserId: "actor-1",
      targetUserId: "target-1",
      action: "managed_user.updated",
    }).then(
      () => null,
      (reason: unknown) => reason,
    );

    expect(error).toEqual(new Error("managed_user_audit_failed:42501"));
    expect((error as Error).message).not.toContain("sensitive database details");
  });
});
