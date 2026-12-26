import type { ManagedUserAuditEntry } from "@/lib/settings/managed-user-admin.types";

type TranslateFn = (key: string, vars?: Record<string, string | number>) => string;

type SafeChangeValue = string | number | boolean | null;

const HIDDEN_WHEN_PRESENT: Record<string, string> = {
  roleId: "roleName",
  permissionId: "permissionKey",
};

const FIELD_LABEL_KEYS: Record<string, string> = {
  roleId: "settings.access.audit.fields.roleId",
  roleName: "settings.access.audit.fields.roleName",
  displayName: "settings.access.audit.fields.displayName",
  email: "settings.access.audit.fields.email",
  previousEmail: "settings.access.audit.fields.previousEmail",
  permissionId: "settings.access.audit.fields.permissionId",
  permissionKey: "settings.access.audit.fields.permissionKey",
  granted: "settings.access.audit.fields.granted",
  reason: "settings.access.audit.fields.reason",
  sessionsRevoked: "settings.access.audit.fields.sessionsRevoked",
  factorCount: "settings.access.audit.fields.factorCount",
  factorType: "settings.access.audit.fields.factorType",
  employeeId: "settings.access.audit.fields.employeeId",
  sendRecoveryEmail: "settings.access.audit.fields.sendRecoveryEmail",
  avatarUrl: "settings.access.audit.fields.avatarUrl",
  profileSynced: "settings.access.audit.fields.profileSynced",
  name: "settings.access.audit.fields.name",
  roleIds: "settings.access.audit.fields.roleIds",
};

export function resolveAuditActionLabel(entry: ManagedUserAuditEntry, t: TranslateFn): string {
  const key = `settings.access.audit.actions.${entry.action}`;
  const translated = t(key);
  return translated === key ? entry.action : translated;
}

export function visibleAuditChangeEntries(
  changes: Record<string, SafeChangeValue>,
): Array<[string, SafeChangeValue]> {
  const keys = new Set(Object.keys(changes));
  return Object.entries(changes).filter(([key]) => {
    const hideWhen = HIDDEN_WHEN_PRESENT[key];
    return !hideWhen || !keys.has(hideWhen);
  });
}

export function resolveAuditFieldLabel(key: string, t: TranslateFn): string {
  const labelKey = FIELD_LABEL_KEYS[key];
  if (!labelKey) return key;
  const translated = t(labelKey);
  return translated === labelKey ? key : translated;
}

export function formatAuditChangeValue(
  key: string,
  value: SafeChangeValue,
  t: TranslateFn,
): string {
  if (value === null) return "—";
  if (key === "granted") {
    if (value === true) return t("settings.access.audit.granted.yes");
    if (value === false) return t("settings.access.audit.granted.no");
    return t("settings.access.audit.granted.removed");
  }
  if (typeof value === "boolean") return value ? t("common.yes") : t("common.no");
  return String(value);
}

export function formatAuditTimestamp(createdAt: string, locale: string): string {
  const parsed = new Date(createdAt);
  return Number.isNaN(parsed.getTime())
    ? createdAt
    : new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
      }).format(parsed);
}
