import { describe, expect, it } from "vitest";

import { checkTemplateHtml, renderTemplate, templatePdfFileName, templatePlaceholders, withPrintCsp, PRINT_CSP } from "../html-template";

const TPL = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{margin:15mm}</style></head><body>
<h1>Leistungsnachweis {{projekt}}</h1><p>Kunde: {{kunde.name}}</p>
<table>{{#positionen}}<tr><td>{{datum}}</td><td>{{text}}</td><td>{{stunden}}</td></tr>{{/positionen}}</table>
{{^positionen}}<p>Keine Positionen</p>{{/positionen}}
<ul>{{#hinweise}}<li>{{.}}</li>{{/hinweise}}</ul></body></html>`;

describe("html templates", () => {
  it("lists placeholders and lists", () => {
    expect(templatePlaceholders(TPL)).toEqual(["projekt", "kunde.name", "positionen", "datum", "text", "stunden", "hinweise"]);
    expect(checkTemplateHtml(TPL)).toMatchObject({ ok: true });
  });

  it("fills values, repeats lists and escapes HTML", () => {
    const out = renderTemplate(TPL, {
      projekt: "Halle <B>",
      kunde: { name: "Muster & Co" },
      positionen: [
        { datum: "04.01.", text: "Montage", stunden: 8 },
        { datum: "05.01.", text: "Prüfung", stunden: 6.5 },
      ],
      hinweise: ["Alles ok"],
    });
    expect(out.missing).toEqual([]);
    expect(out.html).toContain("Leistungsnachweis Halle &lt;B&gt;");
    expect(out.html).toContain("Kunde: Muster &amp; Co");
    expect(out.html.match(/<tr>/g)?.length).toBe(2);
    expect(out.html).toContain("<td>Prüfung</td><td>6.5</td>");
    expect(out.html).not.toContain("Keine Positionen");
    expect(out.html).toContain("<li>Alles ok</li>");
  });

  it("reports missing values and shows the empty block", () => {
    const out = renderTemplate(TPL, { projekt: "X" });
    expect(out.missing).toEqual(expect.arrayContaining(["kunde.name", "positionen", "hinweise"]));
    expect(out.html).toContain("Keine Positionen");
  });

  it("rejects scripts, external resources and broken blocks", () => {
    for (const bad of [
      "<p>x</p><script>alert(1)</script>",
      '<img src="x" onerror="alert(1)">',
      '<link rel="stylesheet" href="https://fonts.example.com/x.css">',
      '<img src="https://example.com/logo.png">',
      '<div style="background:url(http://10.0.0.1/x)">',
      "<iframe></iframe>",
      '<a href="javascript:alert(1)">x</a>',
      "{{#a}}open",
      "{{#a}}x{{/b}}",
    ]) {
      expect(checkTemplateHtml(bad).ok, bad).toBe(false);
    }
    expect(checkTemplateHtml('<img src="data:image/png;base64,AAAA">').ok).toBe(true);
  });

  it("blocks all loading when printing", () => {
    const withHead = withPrintCsp("<html><head><title>t</title></head><body>x</body></html>");
    expect(withHead).toContain(`<head><meta http-equiv="Content-Security-Policy" content="${PRINT_CSP}">`);
    expect(withPrintCsp("<html><body>x</body></html>")).toMatch(/<html><head><meta http-equiv="Content-Security-Policy"/);
    expect(withPrintCsp("<p>x</p>")).toMatch(/^<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv/);
    expect(PRINT_CSP).toContain("default-src 'none'");
  });

  it("builds safe file names", () => {
    expect(templatePdfFileName("Leistungsnachweis Jänner 2027")).toBe("Leistungsnachweis_Janner_2027.pdf");
    expect(templatePdfFileName("../../etc/passwd")).toBe("etcpasswd.pdf");
    expect(templatePdfFileName("***")).toBe("Dokument.pdf");
  });
});
