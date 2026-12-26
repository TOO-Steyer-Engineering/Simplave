import { describe, expect, it } from "vitest";
import { sanitizeSignatureHtml } from "@/lib/mail/signature-sanitize";

describe("sanitizeSignatureHtml", () => {
  it("entfernt script-Tags samt Inhalt", () => {
    const out = sanitizeSignatureHtml("<p>Hallo</p><script>alert(1)</script>");
    expect(out).toBe("<p>Hallo</p>");
  });

  it("entfernt Event-Handler-Attribute", () => {
    const out = sanitizeSignatureHtml('<p onclick="alert(1)">Hallo</p>');
    expect(out).toBe("<p>Hallo</p>");
  });

  it("entfernt javascript:-URLs, behaelt harmlose Links", () => {
    expect(sanitizeSignatureHtml('<a href="javascript:alert(1)">x</a>')).not.toContain(
      "javascript:",
    );
    expect(sanitizeSignatureHtml('<a href="https://nordbau.example">x</a>')).toContain(
      'href="https://nordbau.example"',
    );
  });

  // Outlook-Desktop rendert mit der Word-Engine: Tabellen und inline styles
  // muessen erhalten bleiben, sonst zerfaellt das Layout.
  it("behaelt tabellenbasiertes Layout mit inline styles", () => {
    const html =
      '<table cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:4px" valign="top">A</td></tr></table>';
    const out = sanitizeSignatureHtml(html);
    expect(out).toContain("<table");
    expect(out).toContain("<td");
    expect(out).toContain('style="padding:4px"');
    expect(out).toContain('valign="top"');
  });

  it("behaelt Bilder mit src, alt und Groesse", () => {
    const out = sanitizeSignatureHtml('<img src="https://x.test/l.png" alt="Logo" width="120">');
    expect(out).toContain('src="https://x.test/l.png"');
    expect(out).toContain('alt="Logo"');
    expect(out).toContain('width="120"');
  });

  it("entfernt iframe", () => {
    expect(sanitizeSignatureHtml('<iframe src="https://x.test"></iframe>')).toBe("");
  });

  it("behandelt leere und ungueltige Eingaben ohne Fehler", () => {
    expect(sanitizeSignatureHtml("")).toBe("");
    expect(sanitizeSignatureHtml("<p>offen")).toContain("offen");
  });
});
