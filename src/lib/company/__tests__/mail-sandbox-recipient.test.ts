import { describe, expect, it } from "vitest";
import { rewriteMailRecipientForSandbox } from "../mail-sandbox-recipient";

describe("rewriteMailRecipientForSandbox", () => {
  it("leaves the address unchanged when no sandbox redirect is set", () => {
    expect(rewriteMailRecipientForSandbox("kunde@example.com", null)).toBe("kunde@example.com");
    expect(rewriteMailRecipientForSandbox("kunde@example.com", "")).toBe("kunde@example.com");
  });

  it("rewrites to the sandbox address when configured", () => {
    expect(rewriteMailRecipientForSandbox("kunde@example.com", "qa@internal.test")).toBe(
      "qa@internal.test",
    );
  });

  it("returns null when both sides are empty", () => {
    expect(rewriteMailRecipientForSandbox(null, null)).toBeNull();
  });
});
