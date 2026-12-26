import { describe, expect, it } from "vitest";
import { buildOutlookSignatureDocument } from "@/lib/mail/signature-outlook";

describe("buildOutlookSignatureDocument", () => {
  const base = {
    signatureHtml: '<div data-erp-signature="1"><p>Sandra Hoffmann</p></div>',
    companyName: "Nordbau Demo",
  };

  it("erzeugt ein vollstaendiges HTML-Dokument mit UTF-8-Deklaration", () => {
    const { html } = buildOutlookSignatureDocument(base);
    expect(html).toContain("<html");
    expect(html.toLowerCase()).toContain("charset=utf-8");
    expect(html).toContain("Sandra Hoffmann");
  });

  // Outlook-Desktop rendert mit der Word-Engine: externe Stylesheets greifen
  // nicht, deshalb muessen Schrift und Groesse inline am body stehen.
  it("setzt die Basis-Schrift inline", () => {
    expect(buildOutlookSignatureDocument(base).html).toContain("font-family");
  });

  it("leitet einen dateisystemtauglichen Namen aus der Firma ab", () => {
    expect(buildOutlookSignatureDocument(base).filename).toBe("Nordbau-Demo.htm");
  });

  it("ersetzt unzulaessige Zeichen im Dateinamen", () => {
    const { filename } = buildOutlookSignatureDocument({
      ...base,
      companyName: 'Bau/Technik: "Nord" GmbH',
    });
    expect(filename).toMatch(/^[A-Za-z0-9ÄÖÜäöüß._-]+\.htm$/);
  });

  it("kollabiert wiederholte Trennstriche", () => {
    expect(
      buildOutlookSignatureDocument({ ...base, companyName: "Nordbau Hoch- und Tiefbau GmbH" })
        .filename,
    ).toBe("Nordbau-Hoch-und-Tiefbau-GmbH.htm");
  });

  it("faellt ohne Firmenname auf einen Standardnamen zurueck", () => {
    expect(buildOutlookSignatureDocument({ ...base, companyName: "" }).filename).toBe(
      "Signatur.htm",
    );
  });

  it("faellt auch bei rein unzulaessigem Namen auf den Standard zurueck", () => {
    expect(buildOutlookSignatureDocument({ ...base, companyName: "///" }).filename).toBe(
      "Signatur.htm",
    );
  });
});
