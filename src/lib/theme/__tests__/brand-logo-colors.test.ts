import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import * as generated from "@/components/brand/brand-svgs.generated";
import {
  BRAND_LOGO_ORIGINAL,
  bindBrandSvgToCssVars,
  brandLogoColors,
  brandLogoCssVars,
  prefixSvgIds,
  recolorBrandSvg,
} from "@/lib/theme/brand-logo-colors";
import { effectiveThemeToDomPropertyMap } from "@/lib/theme/effective-theme";

describe("Logo-Farben aus der Themenfarbe", () => {
  it("lässt das Logo beim Standard-Blau unverändert", () => {
    expect(brandLogoColors("#5980a6")).toEqual(BRAND_LOGO_ORIGINAL);
    expect(brandLogoColors(null)).toEqual(BRAND_LOGO_ORIGINAL);
    expect(brandLogoColors("kaputt")).toEqual(BRAND_LOGO_ORIGINAL);
  });

  it("leitet bei Grün alle Blautöne aus der Firmenfarbe ab (auch aus dem Cookie-Wert)", () => {
    const green = brandLogoColors("%232e7d32");
    for (const value of Object.values(green)) expect(value).toMatch(/^#[0-9a-f]{6}$/);
    const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(green.primary.slice(i, i + 2), 16));
    expect(g).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
    expect(green.soft).not.toBe(BRAND_LOGO_ORIGINAL.soft);
  });

  it("setzt die CSS-Variablen über die Theme-Kette", () => {
    const map = effectiveThemeToDomPropertyMap(
      { primary: "#2e7d32", secondary: "#000000", accent: "#000000", background: "#ffffff" } as never,
      "1",
    );
    expect(map["--brand-logo-primary"]).toBe(brandLogoCssVars("#2e7d32")["--brand-logo-primary"]);
  });

  it("ersetzt Blautöne in der SVG, Grau und Weiß bleiben", () => {
    const svg = '<path fill="#2F6FA8"/><path fill="#D3D3D3"/><path stroke="#9FB3C8"/>';
    const fixed = recolorBrandSvg(svg, brandLogoColors("#2e7d32"));
    expect(fixed).not.toContain("#2F6FA8");
    expect(fixed).toContain("#D3D3D3");
    const bound = bindBrandSvgToCssVars(svg);
    expect(bound).toContain('style="fill:var(--brand-logo-primary,#2F6FA8)"');
    expect(bound).toContain('style="stroke:var(--brand-logo-soft,#9FB3C8)"');
    expect(bound).toContain('fill="#D3D3D3"');
  });

  it("macht Ids je Logo eindeutig", () => {
    const svg = '<g id="a" filter="url(#f)"/><filter id="f"/><use href="#a"/>';
    expect(prefixSvgIds(svg, ":r1:")).toBe('<g id="r1-a" filter="url(#r1-f)"/><filter id="r1-f"/><use href="#r1-a"/>');
  });

  it("eingebettete Logos entsprechen den Dateien in public/ (sonst: node scripts/brand/build-brand-svg-module.mjs)", () => {
    const read = (file: string) => readFileSync(join(process.cwd(), "public", file), "utf8").trim();
    expect(generated.MARK_SVG).toBe(read("simplave-mark.svg"));
    expect(generated.MARK_LIGHT_SVG).toBe(read("simplave-mark-light.svg"));
    expect(generated.WORDMARK_SVG).toBe(read("simplave-logo.svg"));
    expect(generated.WORDMARK_LIGHT_SVG).toBe(read("simplave-logo-light.svg"));
  });
});
