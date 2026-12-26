/** @vitest-environment jsdom */
import { describe, expect, it } from "vitest";
import { resolveDomPurify, sanitizeMailHtml } from "../sanitize-mail-html";

describe("resolveDomPurify", () => {
  const instance = {
    addHook: () => undefined,
    removeHook: () => undefined,
    sanitize: (html: string) => html,
  };

  it("nimmt CJS-default (webpack: { default: Instanz })", () => {
    expect(resolveDomPurify({ default: instance })).toBe(instance);
  });

  it("nutzt eine Funktion mit addHook als Instanz, nicht als Factory", () => {
    const callable = Object.assign(function forbiddenFactory() {
      throw new Error("not a factory call");
    }, instance);
    expect(resolveDomPurify(callable)).toBe(callable);
  });

  it("ruft die Factory auf, wenn addHook auf dem Modul fehlt", () => {
    const factory = (_window: unknown) => instance;
    expect(resolveDomPurify(factory)).toBe(instance);
  });

  it("gibt null statt zu werfen, wenn nichts eine Instanz ist", () => {
    expect(resolveDomPurify({})).toBeNull();
    expect(resolveDomPurify(undefined)).toBeNull();
  });
});

describe("sanitizeMailHtml", () => {
  it("behaelt style und https-Bilder", () => {
    const html =
      '<p style="color:red">Hi</p><img src="https://cdn.example/a.png" alt="x">';
    const out = sanitizeMailHtml(html);
    expect(out).toContain("color:red");
    expect(out).toContain("https://cdn.example/a.png");
  });

  it("entfernt script, onerror und javascript-Links", () => {
    const out = sanitizeMailHtml(
      '<p onclick="x">A</p><img src="x" onerror="alert(1)"><a href="javascript:alert(1)">x</a><script>evil()</script>',
    );
    expect(out).not.toMatch(/onerror/i);
    expect(out).not.toMatch(/onclick/i);
    expect(out).not.toMatch(/javascript:/i);
    expect(out).not.toMatch(/<script/i);
  });

  it("behaelt Tabellen-align und center fuer Newsletter-HTML", () => {
    const out = sanitizeMailHtml(
      '<center><table align="center" width="600"><tr><td align="center">G2A</td></tr></table></center>',
    );
    expect(out).toMatch(/align="center"/i);
    expect(out).toMatch(/<center/i);
    expect(out).toContain("G2A");
  });

  it("behaelt td-align an der aeusseren Newsletter-Zelle (G2A-Muster)", () => {
    const out = sanitizeMailHtml(
      '<table style="width:100%; background-color:#27136a" bgcolor="#27136a"><tr><td align="center" class="grad"><table class="wMobile" style="width:600px"><tr><td>Hero</td></tr></table></td></tr></table>',
    );
    expect(out).toMatch(/td[^>]*align="center"/i);
    expect(out).toContain("wMobile");
    expect(out).toContain("Hero");
  });

  it("entfernt script aus einer Uebersetzungs-Antwort", () => {
    const out = sanitizeMailHtml('<p>Hallo</p><script>alert(1)</script>');
    expect(out).toContain("Hallo");
    expect(out).not.toMatch(/<script/i);
  });
});
