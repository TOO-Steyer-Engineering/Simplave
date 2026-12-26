import { describe, expect, it } from "vitest";

import { normalizeHtmlForPdf, parseCssContent, prepareHtmlForChrome, splitSelectorList } from "@/lib/pdf/html-print-normalize";

const page = (css: string, body: string) => `<!DOCTYPE html><html><head><style>${css}</style></head><body>${body}</body></html>`;

describe("normalizeHtmlForPdf", () => {
  it("blendet wie der Browser aus: :empty nur ohne Text, :has() wirkt", () => {
    const out = normalizeHtmlForPdf(
      page(
        ".line:empty{display:none} .row:has(.value:empty){display:none}",
        `<div class="line">Schloßstraße 22</div><div class="line"></div>
         <div class="row">Fällig<span class="value"></span></div><div class="row">Datum<span class="value">27.10.</span></div>`,
      ),
    );
    expect(out).toContain("Schloßstraße 22");
    expect(out).not.toMatch(/<div class="line"><\/div>/);
    expect(out).not.toContain("Fällig");
    expect(out).toContain("Datum");
    expect(out).not.toContain(":empty");
  });

  it("macht ::after im Tabellenkopf zu Text und entfernt den versteckten Originaltext", () => {
    const out = normalizeHtmlForPdf(
      page(
        'th{font-size:0} th::after{font-size:9.5pt;white-space:pre-line} th:nth-child(1)::after{content:"Description\\AУслуги"}',
        "<table><thead><tr><th>Beschr.</th></tr></thead></table>",
      ),
    );
    expect(out).not.toContain("Beschr.");
    expect(out).toMatch(/<span data-pdf-pseudo="after" style="[^"]*display: block[^"]*">Description\nУслуги<\/span>/);
    expect(out).not.toContain("::after");
  });

  it("wendet Druckregeln an und verwirft Bildschirmregeln", () => {
    const out = normalizeHtmlForPdf(
      page("@media print{.page{padding:0}} @media screen and (max-width:760px){.page{padding:24px}}", '<div class="page">x</div>'),
    );
    expect(out).toContain(".page{padding:0}");
    expect(out).not.toContain("24px");
    expect(out).not.toContain("@media");
  });

  it("lässt lange Tabellen mit Kopfzeile umbrechen", () => {
    const out = normalizeHtmlForPdf(page("table{break-inside:avoid}", "<table><thead><tr><th>a</th></tr></thead></table>"));
    expect(out).toMatch(/<table style="break-inside: auto/);
  });
});

describe("CSS-Hilfen", () => {
  it("trennt Selektorlisten nur auf oberster Ebene", () => {
    expect(splitSelectorList('.a:has(.b, .c), .d[data-x="1,2"]')).toEqual([".a:has(.b, .c)", '.d[data-x="1,2"]']);
  });

  it("liest content-Strings mit Escapes", () => {
    expect(parseCssContent('"Qty\\AКол-во"')).toBe("Qty\nКол-во");
    expect(parseCssContent('"a" "b"')).toBe("ab");
    expect(parseCssContent("none")).toBeNull();
    expect(parseCssContent("attr(title)")).toBeNull();
  });
});

describe("Mindesthöhen", () => {
  it("entfernt seitenfüllende Mindesthöhen, kleine bleiben", () => {
    const out = normalizeHtmlForPdf(page(".page{min-height:277mm} .top{min-height:88mm}", '<div class="page"><div class="top">x</div></div>'));
    expect(out).not.toContain("277mm");
    expect(out).toContain("88mm");
  });
});

describe("prepareHtmlForChrome", () => {
  it("nimmt nur seitenfüllende Mindesthöhen und lässt lange Tabellen umbrechen", () => {
    const out = prepareHtmlForChrome(page(".sheet{min-height:277mm;color:red} .box{min-height:20mm}", "<p>x</p>"));
    expect(out).not.toContain("277mm");
    expect(out).toContain("min-height:20mm");
    expect(out).toContain("color:red");
    expect(out).toMatch(/<style data-pdf-print>table:has\(> thead\)\{break-inside:auto!important/);
    expect(out.indexOf("data-pdf-print")).toBeLessThan(out.indexOf("</head>"));
  });
});
