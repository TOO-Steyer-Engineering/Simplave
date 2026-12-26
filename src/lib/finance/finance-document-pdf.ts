/** Standardrand, wenn das Briefpapier keinen `@page`-Rand nennt (20 mm). */
export const DEFAULT_PAGE_MARGIN_PX = 76;

type Margin = { top: number; right: number; bottom: number; left: number };

const UNIT_PX: Record<string, number> = { mm: 96 / 25.4, cm: 96 / 2.54, in: 96, pt: 96 / 72, px: 1 };

function toPx(value: string): number | null {
  const match = value.trim().match(/^(-?\d+(?:\.\d+)?)(mm|cm|in|pt|px)?$/i);
  if (!match) return null;
  const n = Number(match[1]);
  if (n === 0) return 0;
  const unit = (match[2] ?? "px").toLowerCase();
  return Math.round(n * UNIT_PX[unit] * 10) / 10;
}

/**
 * Der PDF-Renderer kennt kein `@page`: den Rand daraus lesen (CSS-Kurzform mit
 * 1–4 Werten) und die Regel aus dem HTML nehmen.
 */
export function pageMarginFromHtml(html: string): { margin: Margin; html: string } {
  const fallback = {
    top: DEFAULT_PAGE_MARGIN_PX,
    right: DEFAULT_PAGE_MARGIN_PX,
    bottom: DEFAULT_PAGE_MARGIN_PX,
    left: DEFAULT_PAGE_MARGIN_PX,
  };
  let margin: Margin = fallback;
  const cleaned = html.replace(/@page\s*\{([^}]*)\}/gi, (_, body: string) => {
    const decl = body.match(/(?:^|;)\s*margin\s*:\s*([^;]+)/i);
    if (decl) {
      const parts = decl[1].trim().split(/\s+/).map(toPx);
      if (parts.length >= 1 && parts.length <= 4 && parts.every((p) => p !== null)) {
        const [t, r = t, b = t, l = r] = parts as number[];
        margin = { top: t, right: r, bottom: b, left: l };
      }
    }
    return "";
  });
  return { margin, html: cleaned };
}

/** Dateiname ohne Endung: „Angebot_AN-2026-0041“. */
export function pdfFileStem(typeLabel: string, number: string): string {
  const stem = [typeLabel, number]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("_")
    .replace(/[^\p{L}\p{N}._-]+/gu, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
  return stem || "Beleg";
}

const FOOTER_FONT_PT = 8;
const FOOTER_LINE_PX = Math.round(FOOTER_FONT_PT * (96 / 72) * 1.4);

/** Zeilen der Fußzeile grob zählen (Umbrüche, Absätze, Tabellenzeilen; Spalten nebeneinander zählen einmal). */
export function footerLineCount(footerHtml: string): number {
  const text = footerHtml.replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, "");
  const breaks = (text.match(/<br\b|<\/p>|<\/tr>|<\/li>/gi) ?? []).length;
  const columns = text.match(/<td\b[^>]*>[\s\S]*?<\/td>/gi);
  const perColumn = columns
    ? Math.max(...columns.map((td) => (td.match(/<br\b|<\/p>|<\/div>/gi) ?? []).length + 1))
    : 0;
  return Math.max(1, perColumn, columns ? 0 : breaks + 1);
}

/** Rand unten mit Fußzeile: halber Blattrand unter ihr, darüber ihre Zeilen und etwas Abstand. */
export function footerMarginPx(bottom: number, footerHtml: string): number {
  const needed = Math.round(bottom / 2) + footerLineCount(footerHtml) * FOOTER_LINE_PX + 12;
  return Math.max(bottom, needed);
}

/** Fußzeilen-Vorlage für Chrome: eigene Seite ohne Stylesheet des Briefpapiers, Schrift explizit. */
export function gotenbergFooterHtml(footerHtml: string, margin: Margin): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0}
body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
.f{box-sizing:border-box;width:100%;padding:0 ${margin.right}px ${Math.round(margin.bottom / 2)}px ${margin.left}px;font-family:Arial,Helvetica,sans-serif;font-size:${FOOTER_FONT_PT}pt;line-height:1.4;color:#444}
.f table{border-collapse:collapse;width:100%}.f td{vertical-align:top;padding:0}.f p{margin:0}
</style></head><body><div class="f">${footerHtml}</div></body></html>`;
}
