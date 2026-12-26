import { describe, expect, it } from "vitest";
import {
  renderSignatureHtml,
  signatureHtmlToText,
  SIGNATURE_MARKER_ATTR,
} from "@/lib/mail/signature-render";

const P = {
  "user.name": "Sandra Hoffmann",
  "user.jobTitle": "Bauleiterin",
  "user.phone": "",
  "company.name": "Nordbau Demo",
  "company.vatId": "DE123456789",
};

describe("renderSignatureHtml", () => {
  it("setzt Platzhalter ein und umschliesst das Ergebnis mit dem Marker", () => {
    const out = renderSignatureHtml({
      templateHtml: "<p>{{user.name}}</p>",
      personalBlockHtml: null,
      placeholders: P,
    });
    expect(out).toContain("Sandra Hoffmann");
    expect(out).toContain(SIGNATURE_MARKER_ATTR);
  });

  // Kernanforderung: die Beschriftung "Tel." verschwindet mit dem leeren Wert.
  // Entscheidend ist, dass VOR dem Einsetzen entschieden wird — sonst bliebe
  // die Zeile wegen ihres statischen Textes stehen.
  it("verwirft eine Zeile samt Beschriftung, wenn ihr Platzhalter leer ist", () => {
    const out = renderSignatureHtml({
      templateHtml: "<p>{{user.name}}</p><p>Tel. {{user.phone}}</p><p>{{company.name}}</p>",
      personalBlockHtml: null,
      placeholders: { ...P, "user.phone": "" },
    });
    expect(out).toContain("Sandra Hoffmann");
    expect(out).toContain("Nordbau Demo");
    expect(out).not.toContain("Tel.");
  });

  it("behaelt Bloecke ohne jeden Platzhalter immer", () => {
    const out = renderSignatureHtml({
      templateHtml: "<p>Mit freundlichen Gruessen</p><p>{{user.phone}}</p>",
      personalBlockHtml: null,
      placeholders: P,
    });
    expect(out).toContain("Mit freundlichen Gruessen");
  });

  // Ein leerer Platzhalter neben einem gefuellten darf die Zeile nicht reissen.
  it("behaelt eine Zeile, wenn mindestens ein Platzhalter gefuellt ist", () => {
    const out = renderSignatureHtml({
      templateHtml: "<p>{{user.name}} · {{user.phone}}</p>",
      personalBlockHtml: null,
      placeholders: P,
    });
    expect(out).toContain("Sandra Hoffmann");
  });

  it("behaelt eine Zeile, sobald der Wert vorhanden ist", () => {
    const out = renderSignatureHtml({
      templateHtml: "<p>Tel. {{user.phone}}</p>",
      personalBlockHtml: null,
      placeholders: { ...P, "user.phone": "030-123" },
    });
    expect(out).toContain("Tel. 030-123");
  });

  it("entfernt leere Tabellenzeilen", () => {
    const out = renderSignatureHtml({
      templateHtml:
        "<table><tr><td>{{user.phone}}</td></tr><tr><td>{{user.name}}</td></tr></table>",
      personalBlockHtml: null,
      placeholders: P,
    });
    expect(out).toContain("Sandra Hoffmann");
    expect(out.match(/<tr/g) ?? []).toHaveLength(1);
  });

  it("escapet Werte, damit Markup nicht zerfaellt", () => {
    const out = renderSignatureHtml({
      templateHtml: "<p>{{company.name}}</p>",
      personalBlockHtml: null,
      placeholders: { "company.name": "Müller & Co <GmbH>" },
    });
    expect(out).toContain("Müller &amp; Co &lt;GmbH&gt;");
    expect(out).not.toContain("<GmbH>");
  });

  it("ersetzt unbekannte Platzhalter durch Leerstring", () => {
    const out = renderSignatureHtml({
      templateHtml: "<p>A{{gibt.es.nicht}}B</p>",
      personalBlockHtml: null,
      placeholders: P,
    });
    expect(out).toContain("AB");
    expect(out).not.toContain("{{");
  });

  it("setzt den persoenlichen Block an die Stelle von personal.block", () => {
    const out = renderSignatureHtml({
      templateHtml: "<p>oben</p>{{personal.block}}<p>unten</p>",
      personalBlockHtml: "<p>mein Zusatz</p>",
      placeholders: P,
    });
    expect(out.indexOf("oben")).toBeLessThan(out.indexOf("mein Zusatz"));
    expect(out.indexOf("mein Zusatz")).toBeLessThan(out.indexOf("unten"));
  });

  it("haengt den Block hinten an, wenn der Platzhalter fehlt", () => {
    const out = renderSignatureHtml({
      templateHtml: "<p>oben</p>",
      personalBlockHtml: "<p>mein Zusatz</p>",
      placeholders: P,
    });
    expect(out.indexOf("oben")).toBeLessThan(out.indexOf("mein Zusatz"));
  });

  it("liefert ohne Vorlage nur den persoenlichen Block", () => {
    const out = renderSignatureHtml({
      templateHtml: null,
      personalBlockHtml: "<p>nur ich</p>",
      placeholders: P,
    });
    expect(out).toContain("nur ich");
  });

  it("liefert Leerstring, wenn beides fehlt", () => {
    expect(
      renderSignatureHtml({ templateHtml: null, personalBlockHtml: null, placeholders: P }),
    ).toBe("");
  });

  it("setzt brand.logoUrl in img src", () => {
    const out = renderSignatureHtml({
      templateHtml: '<img src="{{brand.logoUrl}}" alt="Logo" width="160">',
      personalBlockHtml: null,
      placeholders: { ...P, "brand.logoUrl": "https://app.example.test/api/branding/logo/t" },
    });
    expect(out).toContain('src="https://app.example.test/api/branding/logo/t"');
  });

  it("setzt user.avatarUrl in img src", () => {
    const src = "https://app.example.test/api/users/avatar/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    const out = renderSignatureHtml({
      templateHtml: '<img src="{{user.avatarUrl}}" alt="" width="72">',
      personalBlockHtml: null,
      placeholders: { ...P, "user.avatarUrl": src },
    });
    expect(out).toContain(`src="${src}"`);
  });

  it("entfernt das Avatar-img wenn der Platzhalter leer ist", () => {
    const out = renderSignatureHtml({
      templateHtml: '<p>Hi</p><img src="{{user.avatarUrl}}" alt="">',
      personalBlockHtml: null,
      placeholders: { ...P, "user.avatarUrl": "" },
    });
    expect(out).not.toContain("<img");
    expect(out).toContain("Hi");
  });

  it("entfernt das Logo-img wenn der Platzhalter leer ist", () => {
    const out = renderSignatureHtml({
      templateHtml: '<p>Hi</p><img src="{{brand.logoUrl}}" alt="Logo">',
      personalBlockHtml: null,
      placeholders: { ...P, "brand.logoUrl": "" },
    });
    expect(out).not.toContain("<img");
    expect(out).toContain("Hi");
  });

  it("behaelt bestehende Media-URLs", () => {
    const src = "https://app.example.test/api/branding/media/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
    const out = renderSignatureHtml({
      templateHtml: `<img src="${src}" alt="">`,
      personalBlockHtml: null,
      placeholders: P,
    });
    expect(out).toContain(src);
  });

  it("entfernt Skripte auch aus der Vorlage", () => {
    const out = renderSignatureHtml({
      templateHtml: "<p>x</p><script>alert(1)</script>",
      personalBlockHtml: null,
      placeholders: P,
    });
    expect(out).not.toContain("script");
  });

  // Regressionsschutz: globale Regexe fuehren lastIndex mit. Zwei identische
  // Aufrufe muessen dasselbe Ergebnis liefern.
  it("ist bei mehrfachem Aufruf stabil", () => {
    const input = {
      templateHtml: "<p>oben</p>{{personal.block}}<p>unten</p>",
      personalBlockHtml: "<p>Zusatz</p>",
      placeholders: P,
    };
    expect(renderSignatureHtml(input)).toBe(renderSignatureHtml(input));
  });
});

describe("signatureHtmlToText", () => {
  it("macht aus Bloecken Zeilenumbrueche und entfernt Tags", () => {
    const text = signatureHtmlToText("<p>Sandra Hoffmann</p><p>Nordbau Demo</p>");
    expect(text).toBe("Sandra Hoffmann\nNordbau Demo");
  });

  it("wandelt Entities zurueck", () => {
    expect(signatureHtmlToText("<p>M&uuml;ller &amp; Co</p>")).toBe("Müller & Co");
  });
});
