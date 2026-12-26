import { describe, expect, it } from "vitest";
import { loginBrandColors, loginBrandCookieString, mixHex } from "@/lib/theme/login-brand";

describe("login-brand", () => {
  it("mischt wie color-mix in srgb", () => {
    expect(mixHex("#ffffff", "#000000", 0.5)).toBe("#808080");
    expect(mixHex("#c2410c", "#000000", 1)).toBe("#c2410c");
  });

  it("bleibt ohne oder mit Standardfarbe beim blauen Login", () => {
    expect(loginBrandColors(null)).toBeNull();
    expect(loginBrandColors("kein-hex")).toBeNull();
    expect(loginBrandColors("#5980a6")).toBeNull();
  });

  it("leitet aus der Firmenfarbe einen dunklen Verlauf und den Knopf ab", () => {
    const c = loginBrandColors("#c2410c")!;
    expect(c.ctaBg).toBe(mixHex("#c2410c", "#000000", 0.88));
    expect(c.ctaFg).toBe("#ffffff");
    expect(c.color3).not.toBe("#c2410c");
  });

  it("schreibt nur den Farbwert und löscht das Cookie bei Standardfarbe", () => {
    expect(loginBrandCookieString("#C2410C", true)).toMatch(/^simplave_brand=%23c2410c;path=\/;samesite=lax;secure;max-age=\d+$/);
    expect(loginBrandCookieString("#5980a6", false)).toBe("simplave_brand=;path=/;samesite=lax;max-age=0");
  });
});
