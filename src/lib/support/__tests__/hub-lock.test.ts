import { describe, expect, it } from "vitest";

import { CATALOG_ADDON_IDS, HUB_LOCK_REF, planHubLockPatches } from "@/lib/support/hub-lock";

describe("planHubLockPatches", () => {
  it("legt beim Sperren alle sechs Addons an", () => {
    const patches = planHubLockPatches([], true);
    expect(patches).toHaveLength(6);
    expect(patches.map((p) => p.addon_id).sort()).toEqual([...CATALOG_ADDON_IDS].sort());
    expect(patches.every((p) => p.nextStatus === "grace_suspended" && p.nextRef === HUB_LOCK_REF)).toBe(
      true,
    );
  });

  it("entsperrt nur vendor_hub_lock + grace_suspended", () => {
    const patches = planHubLockPatches(
      [
        { addon_id: "hr_plus", status: "grace_suspended", payment_provider_ref: HUB_LOCK_REF },
        { addon_id: "finance_plus", status: "expired", payment_provider_ref: HUB_LOCK_REF },
        { addon_id: "projects_plus", status: "grace_suspended", payment_provider_ref: "stripe" },
      ],
      false,
    );
    expect(patches).toEqual([
      { addon_id: "hr_plus", nextStatus: "active", nextRef: null },
    ]);
  });

  it("sperrt vorhandene Zeilen unabhängig vom alten Status", () => {
    const patches = planHubLockPatches(
      [{ addon_id: "hr_plus", status: "active", payment_provider_ref: null }],
      true,
    );
    const hr = patches.find((p) => p.addon_id === "hr_plus");
    expect(hr).toEqual({
      addon_id: "hr_plus",
      nextStatus: "grace_suspended",
      nextRef: HUB_LOCK_REF,
    });
  });
});
