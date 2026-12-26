import { describe, expect, it } from "vitest";
import { sanitizeAppReturnPath } from "../public-app-url";

describe("sanitizeAppReturnPath", () => {
  it("erlaubt Settings-Rückkehr nach Mail-OAuth", () => {
    expect(sanitizeAppReturnPath("/settings/integrations/email")).toBe(
      "/settings/integrations/email",
    );
  });

  it("erlaubt Dashboard-Pfade inkl. Query", () => {
    expect(sanitizeAppReturnPath("/dashboard/mail/settings?connected=1")).toBe(
      "/dashboard/mail/settings?connected=1",
    );
  });

  it("erlaubt die Heute-Startseite", () => {
    expect(sanitizeAppReturnPath("/today")).toBe("/today");
    expect(sanitizeAppReturnPath("/heute")).toBe("/heute");
  });

  it("weist offene Redirects ab", () => {
    expect(sanitizeAppReturnPath("//evil.example")).toBeNull();
    expect(sanitizeAppReturnPath("https://evil.example/settings")).toBeNull();
    expect(sanitizeAppReturnPath("/login")).toBeNull();
  });
});
