import { describe, expect, it } from "vitest";
import { clampTenantQuota } from "../installation-limits";

describe("installation-limits", () => {
  it("does not cap tenant count at 10", () => {
    expect(clampTenantQuota(50)).toBe(50);
    expect(clampTenantQuota(9999)).toBe(9999);
  });
});
