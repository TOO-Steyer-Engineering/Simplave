export const HUB_LOCK_REF = "vendor_hub_lock";

export const CATALOG_ADDON_IDS = [
  "hr_plus",
  "finance_plus",
  "projects_plus",
  "email_plus",
  "templates_plus",
  "self_hosted_enterprise",
] as const;

export type EntitlementRow = {
  addon_id: string;
  status: string;
  payment_provider_ref: string | null;
};

export type EntitlementPatch = {
  addon_id: string;
  nextStatus: "grace_suspended" | "active";
  nextRef: string | null;
};

export function planHubLockPatches(rows: EntitlementRow[], suspended: boolean): EntitlementPatch[] {
  if (suspended) {
    return CATALOG_ADDON_IDS.map((addon_id) => ({
      addon_id,
      nextStatus: "grace_suspended",
      nextRef: HUB_LOCK_REF,
    }));
  }
  return rows
    .filter((r) => r.payment_provider_ref === HUB_LOCK_REF && r.status === "grace_suspended")
    .map((r) => ({ addon_id: r.addon_id, nextStatus: "active" as const, nextRef: null }));
}
