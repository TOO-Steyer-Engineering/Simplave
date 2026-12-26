import type { TenantSwitcherTenant } from "@/app/(main)/TenantSwitcher";

export type NotificationListScope = "current" | "all";
export type NotificationBellAriaKind = "none" | "total" | "totalAndOther";

export function dedupeTenants(tenants: TenantSwitcherTenant[]): TenantSwitcherTenant[] {
  const map = new Map<string, TenantSwitcherTenant>();
  for (const t of tenants) {
    const prev = map.get(t.tenantId);
    if (!prev) {
      map.set(t.tenantId, { ...t });
    } else {
      map.set(t.tenantId, {
        ...prev,
        isActive: prev.isActive || t.isActive,
        isDefault: prev.isDefault || t.isDefault,
      });
    }
  }
  return Array.from(map.values());
}

export function activeTenantId(tenants: TenantSwitcherTenant[]): string | null {
  return dedupeTenants(tenants).find((t) => t.isActive)?.tenantId ?? null;
}

export function hasMultipleTenants(tenants: TenantSwitcherTenant[]): boolean {
  return dedupeTenants(tenants).length > 1;
}

export function shouldApplyCurrentTenantEq(
  scope: NotificationListScope,
  currentTenantId: string | null,
): boolean {
  return scope === "current" && Boolean(currentTenantId);
}

export function resolveTenantName(
  tenantId: string,
  tenants: TenantSwitcherTenant[],
): string | null {
  return dedupeTenants(tenants).find((t) => t.tenantId === tenantId)?.tenantName ?? null;
}

export function visibleIdsForBulk(notifications: { id: string }[]): string[] {
  return notifications.map((n) => n.id);
}

export function notificationBellAriaKind(
  unreadTotal: number,
  otherUnread: number,
): NotificationBellAriaKind {
  if (unreadTotal <= 0) return "none";
  if (otherUnread > 0) return "totalAndOther";
  return "total";
}
