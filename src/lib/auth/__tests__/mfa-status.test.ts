import { describe, expect, it } from "vitest";

import {
  isMfaEnrollmentRequired,
  isMfaSetupPath,
  mfaReminderBodyKind,
  parseMyMfaStatus,
  shouldShowMfaReminder,
} from "../mfa-status";

describe("parseMyMfaStatus", () => {
  it("reads the first RPC row", () => {
    expect(
      parseMyMfaStatus([
        { enrolled: false, deadline: "2026-08-20T00:00:00Z", grace_expired: true },
      ]),
    ).toEqual({
      enrolled: false,
      deadline: "2026-08-20T00:00:00Z",
      grace_expired: true,
    });
  });

  it("returns null for empty payloads", () => {
    expect(parseMyMfaStatus(null)).toBeNull();
    expect(parseMyMfaStatus([])).toBeNull();
  });
});

describe("isMfaEnrollmentRequired", () => {
  it("is true only after grace expired without enrollment", () => {
    expect(
      isMfaEnrollmentRequired({ enrolled: false, grace_expired: true }),
    ).toBe(true);
    expect(
      isMfaEnrollmentRequired({ enrolled: false, grace_expired: false }),
    ).toBe(false);
    expect(
      isMfaEnrollmentRequired({ enrolled: true, grace_expired: true }),
    ).toBe(false);
    expect(isMfaEnrollmentRequired(null)).toBe(false);
  });
});

describe("shouldShowMfaReminder", () => {
  it("stays visible after the grace deadline until 2FA is enrolled", () => {
    expect(shouldShowMfaReminder({ enrolled: false }, false)).toBe(true);
    expect(shouldShowMfaReminder({ enrolled: true }, false)).toBe(false);
    expect(shouldShowMfaReminder({ enrolled: false }, true)).toBe(false);
  });
});

describe("mfaReminderBodyKind", () => {
  it("uses the mandatory copy after grace expiry", () => {
    expect(
      mfaReminderBodyKind({
        grace_expired: true,
        deadline: "2026-08-20T00:00:00Z",
      }),
    ).toBe("required");
  });
});

describe("isMfaSetupPath", () => {
  it("allows the security settings route", () => {
    expect(isMfaSetupPath("/settings/app/security")).toBe(true);
    expect(isMfaSetupPath("/dashboard/crm")).toBe(false);
  });
});
