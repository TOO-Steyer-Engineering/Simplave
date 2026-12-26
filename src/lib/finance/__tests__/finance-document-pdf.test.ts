import { describe, expect, it } from "vitest";
import {
  DEFAULT_PAGE_MARGIN_PX,
  footerLineCount,
  footerMarginPx,
  gotenbergFooterHtml,
  pageMarginFromHtml,
  pdfFileStem,
} from "@/lib/finance/finance-document-pdf";

describe("finance document pdf helpers", () => {
  it("liest den Rand aus @page und entfernt die Regel", () => {
    const { margin, html } = pageMarginFromHtml("<style>@page { size: A4; margin: 20mm 15mm; } body{}</style>");
    expect(margin.top).toBeCloseTo(75.6, 1);
    expect(margin.left).toBeCloseTo(56.7, 1);
    expect(margin.bottom).toBe(margin.top);
    expect(html).toBe("<style> body{}</style>");
  });

  it("nimmt ohne @page den Standardrand und akzeptiert 0", () => {
    expect(pageMarginFromHtml("<p>x</p>").margin.top).toBe(DEFAULT_PAGE_MARGIN_PX);
    expect(pageMarginFromHtml("@page{margin:0}").margin).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });

  it("baut einen sicheren Dateinamen", () => {
    expect(pdfFileStem("Angebot", "AN-2026-0041")).toBe("Angebot_AN-2026-0041");
    expect(pdfFileStem("Счёт", "R/2026 1")).toBe("Счёт_R-2026-1");
    expect(pdfFileStem("", "")).toBe("Beleg");
  });
});

describe("Fußzeile im Chrome-Druck", () => {
  it("zählt Zeilen, nebeneinanderstehende Spalten nur einmal", () => {
    expect(footerLineCount("Firma · Straße")).toBe(1);
    expect(footerLineCount("a<br>b<br/>c")).toBe(3);
    expect(footerLineCount("<table><tr><td>a<br>b</td><td>c<br>d<br>e</td></tr></table>")).toBe(3);
  });

  it("macht den Rand unten so hoch, dass die Fußzeile hineinpasst", () => {
    expect(footerMarginPx(76, "eine Zeile")).toBe(76);
    expect(footerMarginPx(76, "1<br>2<br>3<br>4<br>5")).toBeGreaterThan(76 / 2 + 5 * 14);
  });

  it("baut eine eigene Seite mit Seitenzähler und Blattrand", () => {
    const html = gotenbergFooterHtml('Seite <span class="pageNumber"></span>', { top: 76, right: 40, bottom: 76, left: 50 });
    expect(html).toMatch(/^<!doctype html>/);
    expect(html).toContain('<span class="pageNumber"></span>');
    expect(html).toContain("padding:0 40px 38px 50px");
    expect(html).toContain("font-size:8pt");
  });
});
