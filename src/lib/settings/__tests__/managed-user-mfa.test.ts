import { describe, expect, it } from "vitest";

import {
  earliestVerifiedMfaEnrolledAt,
  hasAnyMfaFactor,
  hasVerifiedMfaFactor,
  shouldRevokeSessionsOnMfaReset,
} from "../managed-user-mfa";

describe("hasVerifiedMfaFactor", () => {
  it("is true when at least one factor is verified", () => {
    expect(
      hasVerifiedMfaFactor([
        { id: "f1", status: "unverified", factor_type: "totp" },
        { id: "f2", status: "verified", factor_type: "totp" },
      ]),
    ).toBe(true);
  });

  it("is false when no verified factor exists", () => {
    expect(
      hasVerifiedMfaFactor([{ id: "f1", status: "unverified", factor_type: "totp" }]),
    ).toBe(false);
    expect(hasVerifiedMfaFactor([])).toBe(false);
  });
});

describe("hasAnyMfaFactor", () => {
  it("is true for pending unverified factors so admins can reset them", () => {
    expect(hasAnyMfaFactor([{ id: "f1", status: "unverified", factor_type: "totp" }])).toBe(true);
    expect(hasAnyMfaFactor([])).toBe(false);
  });
});

describe("shouldRevokeSessionsOnMfaReset", () => {
  it("revokes sessions for another user", () => {
    expect(shouldRevokeSessionsOnMfaReset("actor", "target")).toBe(true);
  });

  it("keeps sessions when resetting the acting account", () => {
    expect(shouldRevokeSessionsOnMfaReset("actor", "actor")).toBe(false);
  });
});

describe("earliestVerifiedMfaEnrolledAt", () => {
  it("returns the earliest verified factor timestamp", () => {
    expect(
      earliestVerifiedMfaEnrolledAt([
        {
          id: "f1",
          status: "verified",
          factor_type: "totp",
          created_at: "2026-06-10T12:00:00.000Z",
        },
        {
          id: "f2",
          status: "verified",
          factor_type: "totp",
          created_at: "2026-05-01T08:30:00.000Z",
        },
      ]),
    ).toBe("2026-05-01T08:30:00.000Z");
  });

  it("returns null when no verified factor exists", () => {
    expect(
      earliestVerifiedMfaEnrolledAt([
        { id: "f1", status: "unverified", factor_type: "totp", created_at: "2026-06-10T12:00:00.000Z" },
      ]),
    ).toBeNull();
  });
});
