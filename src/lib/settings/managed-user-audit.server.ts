import type { SupabaseClient } from "@supabase/supabase-js";

const SECRET_KEYS = new Set([
  "password",
  "token",
  "access_token",
  "refresh_token",
  "recovery_token",
  "service_role_key",
]);

function sanitizeManagedUserAuditValue(value: unknown): unknown {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeManagedUserAuditValue);
  }
  if (value && typeof value === "object") {
    return sanitizeManagedUserAuditObject(value);
  }
  return value;
}

function sanitizeManagedUserAuditObject(
  input: object,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input).flatMap(([key, value]) => {
      if (SECRET_KEYS.has(key.toLowerCase())) return [];
      return [[key, sanitizeManagedUserAuditValue(value)]];
    }),
  );
}

export function sanitizeManagedUserAuditChanges(
  input: Record<string, unknown>,
): Record<string, unknown> {
  return sanitizeManagedUserAuditObject(input);
}

export async function writeManagedUserAudit(
  service: SupabaseClient,
  input: {
    tenantId: string;
    actorUserId: string;
    targetUserId: string;
    action: string;
    changes?: Record<string, unknown>;
  },
): Promise<void> {
  const { error } = await service.from("audit_log").insert({
    tenant_id: input.tenantId,
    actor_user_id: input.actorUserId,
    action: input.action,
    entity_key: "managed_user",
    entity_id: input.targetUserId,
    changes: sanitizeManagedUserAuditChanges(input.changes ?? {}),
  });
  if (error) throw new Error(`managed_user_audit_failed:${error.code ?? "unknown"}`);
}
