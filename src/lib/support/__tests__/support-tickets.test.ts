import { describe, expect, it } from "vitest";

describe("support ticket module", () => {
  it("exports ticket type definitions", async () => {
    const mod = await import("@/lib/support/support-ticket-types");
    expect(typeof mod).toBe("object");
  });
});
