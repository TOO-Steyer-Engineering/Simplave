import { describe, expect, it } from "vitest";
import { isDynamicRouteSegment, resolveShellBackHref } from "../shell-back-route";

describe("isDynamicRouteSegment", () => {
  it("erkennt UUIDs und numerische IDs", () => {
    expect(isDynamicRouteSegment("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    expect(isDynamicRouteSegment("42")).toBe(true);
    expect(isDynamicRouteSegment("hr-core-employees")).toBe(false);
    expect(isDynamicRouteSegment("new")).toBe(false);
    expect(isDynamicRouteSegment("finance-core-payment-confirmations")).toBe(false);
    expect(isDynamicRouteSegment("finance-core-credit-notes")).toBe(false);
  });
});

describe("resolveShellBackHref", () => {
  it("liefert immer null (Shell-Zurück abgeschaltet, Arni-Menü-IA)", () => {
    expect(resolveShellBackHref("/dashboard")).toBeNull();
    expect(resolveShellBackHref("/dashboard/projects/list")).toBeNull();
    expect(
      resolveShellBackHref("/dashboard/projects/550e8400-e29b-41d4-a716-446655440000"),
    ).toBeNull();
    expect(
      resolveShellBackHref("/dashboard/hr/hr-core-employees/550e8400-e29b-41d4-a716-446655440000"),
    ).toBeNull();
    expect(resolveShellBackHref("/dashboard/hr/hr-core-employees/new")).toBeNull();
  });
});
