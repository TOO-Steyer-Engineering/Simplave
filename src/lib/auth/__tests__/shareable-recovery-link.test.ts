import { describe, expect, it } from "vitest";

import { buildShareableRecoveryLink } from "../shareable-recovery-link";

describe("buildShareableRecoveryLink", () => {
  it("builds a landing URL from hashed_token so chat previews cannot consume it", () => {
    expect(
      buildShareableRecoveryLink({
        origin: "https://simplave.example.com",
        hashedToken: "tok_abc",
      }),
    ).toBe(
      "https://simplave.example.com/auth/reset-password?token_hash=tok_abc&type=recovery",
    );
  });

  it("does not point at GoTrue verify", () => {
    const link = buildShareableRecoveryLink({
      origin: "https://example.test/",
      hashedToken: "xyz",
    });
    expect(link).not.toMatch(/\/verify/);
    expect(link).not.toMatch(/\/api\/database\/auth/);
  });

  it("falls back to the token query param on an action_link", () => {
    expect(
      buildShareableRecoveryLink({
        origin: "https://example.test",
        actionLink:
          "https://example.test/api/database/auth/v1/verify?token=from-link&type=recovery&redirect_to=https://example.test/auth/reset-password",
      }),
    ).toBe(
      "https://example.test/auth/reset-password?token_hash=from-link&type=recovery",
    );
  });

  it("returns null when neither hashed token nor action link token exists", () => {
    expect(
      buildShareableRecoveryLink({
        origin: "https://example.test",
      }),
    ).toBeNull();
  });
});
