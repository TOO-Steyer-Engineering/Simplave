import { describe, it, expect } from "vitest";
import { getSessionTenantId } from "./sessionTenant";

describe("sessionTenant (P2B)", () => {
  it("exports async resolver for session tenant", () => {
    expect(typeof getSessionTenantId).toBe("function");
  });
});
