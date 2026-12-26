import { describe, expect, it } from "vitest";
import {
  EASYERP_N8N_BRAND_ICON_SEGMENT,
  injectN8nBrandingHtml,
  isN8nBrandIconPath,
  isN8nFaviconAssetPath,
  n8nBrandIconProxyPath,
} from "../n8n-branding";

describe("n8n-branding", () => {
  it("erkennt Favicon-Pfade", () => {
    expect(isN8nFaviconAssetPath("favicon.ico")).toBe(true);
    expect(isN8nFaviconAssetPath("favicon-32x32.png")).toBe(true);
    expect(isN8nFaviconAssetPath("assets/index.js")).toBe(false);
  });

  it("erkennt den virtuellen Brand-Icon-Pfad", () => {
    expect(isN8nBrandIconPath([EASYERP_N8N_BRAND_ICON_SEGMENT])).toBe(true);
    expect(isN8nBrandIconPath(["rest", "settings"])).toBe(false);
    expect(n8nBrandIconProxyPath()).toBe("/api/automations/__easyerp__/brand-icon");
  });

  it("injiziert Favicon-Link und Logo-CSS in HTML", () => {
    const html = "<!doctype html><html><head><title>n8n</title></head><body></body></html>";
    const out = injectN8nBrandingHtml(html, "/api/automations/__easyerp__/brand-icon");
    expect(out).toContain('data-easyerp-branding="icon"');
    expect(out).toContain('data-easyerp-branding="logo"');
    expect(out).toContain('[data-test-id="n8n-logo"]');
    expect(out.indexOf('data-easyerp-branding="icon"')).toBeLessThan(out.indexOf("</head>"));
  });
});
