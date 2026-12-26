/** Praktisch unbegrenzt — Firmenzahl wird nicht mehr über ein UI-Limit gedeckelt. */
export const DEFAULT_TENANT_QUOTA = 9999;
export const MAX_TENANT_QUOTA = 9999;
export const MIN_TENANT_QUOTA = 1;

export function clampTenantQuota(value: number): number {
  const n = Math.floor(value);
  if (!Number.isFinite(n)) return DEFAULT_TENANT_QUOTA;
  return Math.min(Math.max(n, MIN_TENANT_QUOTA), MAX_TENANT_QUOTA);
}
