import { describe, expect, it } from "vitest";

import { normalizeAuthActionLink } from "../normalize-auth-action-link";

describe("normalizeAuthActionLink", () => {
  it("rewrites SITE_URL/verify to the database auth proxy", () => {
    expect(
      normalizeAuthActionLink(
        "https://simplave.example.com/verify?token=abc&type=recovery&redirect_to=https://simplave.example.com/auth/reset-password",
      ),
    ).toBe(
      "https://simplave.example.com/api/database/auth/v1/verify?token=abc&type=recovery&redirect_to=https://simplave.example.com/auth/reset-password",
    );
  });

  it("rewrites /auth/v1/verify to the database auth proxy", () => {
    expect(
      normalizeAuthActionLink(
        "https://example.test/auth/v1/verify?token=abc&type=recovery",
      ),
    ).toBe("https://example.test/api/database/auth/v1/verify?token=abc&type=recovery");
  });

  it("leaves already-correct proxy links unchanged", () => {
    const link =
      "https://example.test/api/database/auth/v1/verify?token=abc&type=recovery";
    expect(normalizeAuthActionLink(link)).toBe(link);
  });

  it("returns empty/invalid input unchanged", () => {
    expect(normalizeAuthActionLink("")).toBe("");
    expect(normalizeAuthActionLink("not-a-url")).toBe("not-a-url");
  });
});
