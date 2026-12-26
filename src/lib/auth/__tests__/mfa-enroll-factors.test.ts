import { describe, expect, it } from "vitest";

import {
  resolveMfaClientErrorKey,
  unverifiedTotpFactorIds,
} from "../mfa-enroll-factors";

describe("unverifiedTotpFactorIds", () => {
  it("picks unverified TOTP factors from all, not only the verified totp list", () => {
    expect(
      unverifiedTotpFactorIds({
        totp: [{ id: "verified-1", status: "verified", factor_type: "totp" }],
        all: [
          { id: "verified-1", status: "verified", factor_type: "totp" },
          { id: "pending-1", status: "unverified", factor_type: "totp" },
          { id: "pending-2", status: "unverified", factor_type: "totp" },
        ],
      }),
    ).toEqual(["pending-1", "pending-2"]);
  });

  it("returns empty when only verified factors exist", () => {
    expect(
      unverifiedTotpFactorIds({
        totp: [{ id: "verified-1", status: "verified", factor_type: "totp" }],
        all: [{ id: "verified-1", status: "verified", factor_type: "totp" }],
      }),
    ).toEqual([]);
  });
});

describe("resolveMfaClientErrorKey", () => {
  it("maps the factor-limit error for enroll and verify", () => {
    expect(
      resolveMfaClientErrorKey({ code: "too_many_enrolled_mfa_factors" }, "enroll"),
    ).toBe("security.twoFactor.errorTooManyFactors");
    expect(
      resolveMfaClientErrorKey({ code: "too_many_enrolled_mfa_factors" }, "verify"),
    ).toBe("security.twoFactor.errorTooManyFactors");
  });

  it("falls back to the action-specific message", () => {
    expect(resolveMfaClientErrorKey({ code: "mfa_verification_failed" }, "verify")).toBe(
      "security.twoFactor.errorVerify",
    );
    expect(resolveMfaClientErrorKey(null, "enroll")).toBe("security.twoFactor.errorEnroll");
  });
});
