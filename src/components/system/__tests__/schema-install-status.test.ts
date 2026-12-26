import { describe, expect, it } from "vitest";
import { isSuccessfulSchemaInstallStatus } from "../use-live-schema-install-status";

describe("isSuccessfulSchemaInstallStatus", () => {
  it("treats ready as success", () => {
    expect(
      isSuccessfulSchemaInstallStatus({
        ready: true,
        installation: { phase: "installing" },
      }),
    ).toBe(true);
  });

  it("treats completed phase as success even if ready is still false", () => {
    expect(
      isSuccessfulSchemaInstallStatus({
        ready: false,
        installation: { phase: "completed" },
      }),
    ).toBe(true);
  });

  it("does not treat an in-progress install as success", () => {
    expect(
      isSuccessfulSchemaInstallStatus({
        ready: false,
        installation: { phase: "installing" },
      }),
    ).toBe(false);
  });
});
