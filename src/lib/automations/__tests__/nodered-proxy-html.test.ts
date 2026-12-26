import { describe, expect, it } from "vitest";
import {
  NODERED_EDITOR_BASE_HREF,
  NODERED_FORCED_EDITOR_LANGUAGE,
  injectNodeRedBaseHref,
  injectNodeRedEditorLanguageLock,
  injectNodeRedNodeTheme,
  patchNodeRedEditorHtml,
} from "../nodered-proxy-html";

describe("nodered-proxy-html", () => {
  it("injiziert <base> am Anfang von <head>, vor den Asset-Links", () => {
    const html =
      '<!DOCTYPE html><html><head><meta charset="utf-8">' +
      '<link rel="stylesheet" href="vendor/jquery/css/base/jquery-ui.min.css">' +
      "</head><body></body></html>";
    const out = injectNodeRedBaseHref(html);
    expect(out).toContain(`<base href="${NODERED_EDITOR_BASE_HREF}">`);
    expect(out.indexOf("<base")).toBeLessThan(out.indexOf('href="vendor/'));
    expect(out.indexOf("<head>")).toBeLessThan(out.indexOf("<base"));
  });

  it("nutzt standardmäßig /api/automations/ mit Trailing-Slash", () => {
    expect(NODERED_EDITOR_BASE_HREF).toBe("/api/automations/");
  });

  it("fügt keinen zweiten <base>-Tag hinzu, wenn bereits vorhanden", () => {
    const html = '<head><base href="/other/"></head>';
    expect(injectNodeRedBaseHref(html)).toBe(html);
  });

  it("erlaubt einen abweichenden baseHref und escaped Anführungszeichen", () => {
    const out = injectNodeRedBaseHref("<head></head>", '/api/automations/"x/');
    expect(out).toContain('<base href="/api/automations/&quot;x/">');
  });

  it("stellt den Tag voran, wenn kein <head> existiert", () => {
    const out = injectNodeRedBaseHref("<body>x</body>");
    expect(out.startsWith(`<base href="${NODERED_EDITOR_BASE_HREF}">`)).toBe(true);
  });

  it("lockt die Editor-Sprache via localStorage im <head>", () => {
    const html = "<html><head><script src=\"red/red.min.js\"></script></head></html>";
    const out = injectNodeRedEditorLanguageLock(html);
    expect(out).toContain("data-easyerp-lang-lock");
    expect(out).toContain(`localStorage.setItem("editor-language","${NODERED_FORCED_EDITOR_LANGUAGE}")`);
    // Vor dem Bootstrap-Skript.
    expect(out.indexOf("data-easyerp-lang-lock")).toBeLessThan(out.indexOf('src="red/'));
  });

  it("injiziert das Sprach-Lock nicht doppelt", () => {
    const once = injectNodeRedEditorLanguageLock("<head></head>");
    expect(injectNodeRedEditorLanguageLock(once)).toBe(once);
  });

  it("bereinigt ungültige Zeichen im Sprachcode", () => {
    const out = injectNodeRedEditorLanguageLock("<head></head>", 'en-US");alert(1)//');
    expect(out).toContain('localStorage.setItem("editor-language","en-USalert")');
  });

  it("patchNodeRedEditorHtml wendet <base>, Sprach-Lock UND Node-Theme an", () => {
    const html = "<html><head></head><body></body></html>";
    const out = patchNodeRedEditorHtml(html);
    expect(out).toContain(`<base href="${NODERED_EDITOR_BASE_HREF}">`);
    expect(out).toContain("data-easyerp-lang-lock");
    expect(out).toContain("data-easyerp-node-theme");
  });

  it("injiziert EasyERP-Node-Farben in den Editor (Trigger heller als Action/Status)", () => {
    const html = "<html><head></head><body></body></html>";
    const out = injectNodeRedNodeTheme(html);
    expect(out).toContain("data-easyerp-node-theme");
    expect(out).toContain("#red-ui-palette-node-easyerp-trigger");
    expect(out).toContain("#red-ui-palette-node-easyerp-action");
    expect(out).toContain("#red-ui-palette-node-easyerp-status");
    expect(out).toContain("--theme-brand-primary");
    expect(out).toContain("color-mix");
    const triggerMix = out.match(
      /#red-ui-palette-node-easyerp-trigger\s*\{[^}]*color-mix\(in srgb, var\(--easyerp-nr-brand\) (\d+)%/u,
    );
    const actionMix = out.match(
      /#red-ui-palette-node-easyerp-action,\s*#red-ui-palette-node-easyerp-status\s*\{[^}]*color-mix\(in srgb, var\(--easyerp-nr-brand\) (\d+)%/u,
    );
    expect(triggerMix?.[1]).toBeDefined();
    expect(actionMix?.[1]).toBeDefined();
    expect(Number(triggerMix?.[1])).toBeLessThan(Number(actionMix?.[1]));
  });

  it("injiziert das Node-Theme nicht doppelt", () => {
    const once = injectNodeRedNodeTheme("<head></head>");
    expect(injectNodeRedNodeTheme(once)).toBe(once);
  });
});
