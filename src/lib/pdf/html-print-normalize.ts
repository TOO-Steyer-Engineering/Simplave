import { JSDOM } from "jsdom";
import postcss from "postcss";

/**
 * Bereitet Briefpapier-HTML für den PDF-Renderer (takumi) so auf, wie ein Browser es druckt.
 * takumi kennt einiges nicht oder anders (Oktober 2026, gemessen):
 * - `:empty` blendet auch Elemente mit Text aus, `:has()` wirkt gar nicht,
 * - `::before`/`::after` erzeugen in Tabellenzellen keinen Text,
 * - `@media print` wird nicht angewendet.
 * Deshalb: Ausgeblendetes wird entfernt, Pseudo-Inhalte werden echter Text, Druckregeln gelten.
 */

type Pseudo = "before" | "after";
type Decl = { prop: string; value: string; important: boolean };
type Rule = { selectors: string[]; decls: Decl[]; node: postcss.Rule };

/** Ab dieser Mindesthöhe (≈ 130 mm) gilt eine Regel als „Blatt nachbilden“. */
const PAGE_FILLING_MIN_HEIGHT_PX = 490;

const LENGTH_UNIT_PX: Record<string, number> = { px: 1, mm: 96 / 25.4, cm: 96 / 2.54, in: 96, pt: 96 / 72 };

/** Feste Länge in Pixel; vh gilt als Blatthöhe. Relative Angaben (%, em) liefern null. */
export function cssLengthPx(value: string): number | null {
  const m = value.trim().match(/^(\d+(?:\.\d+)?)(px|mm|cm|in|pt|vh)$/i);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (unit === "vh") return n >= 50 ? Number.POSITIVE_INFINITY : 0;
  return n * LENGTH_UNIT_PX[unit];
}

const PSEUDO_RE = /::?(before|after)\s*$/i;

/** Selektorliste an Kommas auf oberster Ebene trennen (nicht in Klammern oder Strings). */
export function splitSelectorList(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let current = "";
  for (const ch of list) {
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    else if (ch === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/** CSS-`content` aus einem oder mehreren Strings lesen (`\A` = Zeilenumbruch); sonst null. */
export function parseCssContent(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || /^(none|normal)$/i.test(trimmed)) return null;
  const re = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'/gy;
  let out = "";
  let rest = trimmed;
  while (rest.length > 0) {
    re.lastIndex = 0;
    const m = re.exec(rest);
    if (!m) return null;
    const raw = m[1] ?? m[2] ?? "";
    out += raw.replace(/\\([0-9a-fA-F]{1,6})\s?|\\(.)/g, (_, hex: string | undefined, ch: string | undefined) =>
      hex ? String.fromCodePoint(parseInt(hex, 16)) : (ch ?? ""),
    );
    rest = rest.slice(m[0].length).trimStart();
  }
  return out;
}

function collectRules(roots: postcss.Root[]): Rule[] {
  const rules: Rule[] = [];
  const add = (node: postcss.Rule) => {
    const decls: Decl[] = [];
    node.each((child) => {
      if (child.type === "decl") decls.push({ prop: child.prop.toLowerCase(), value: child.value, important: child.important });
    });
    rules.push({ selectors: splitSelectorList(node.selector), decls, node });
  };
  for (const root of roots) {
    root.each((node) => {
      if (node.type === "rule") add(node);
      else if (node.type === "atrule" && node.name.toLowerCase() === "media" && /\bprint\b/i.test(node.params)) {
        node.each((inner) => {
          if (inner.type === "rule") add(inner);
        });
      }
    });
  }
  return rules;
}

function safeQuery(doc: Document, selector: string): Element[] {
  try {
    return [...doc.querySelectorAll(selector)];
  } catch {
    return [];
  }
}

export function normalizeHtmlForPdf(html: string): string {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const styleEls = [...doc.querySelectorAll("style")] as HTMLStyleElement[];
  const roots = styleEls.map((el) => {
    try {
      return postcss.parse(el.textContent ?? "");
    } catch {
      return postcss.root();
    }
  });
  const rules = collectRules(roots);

  // 1) Ausblenden wie der Browser: letzte display-Angabe gewinnt (Quellreihenfolge, !important vorn).
  const displayOf = new Map<Element, { value: string; important: boolean }>();
  for (const rule of rules) {
    const decl = [...rule.decls].reverse().find((d) => d.prop === "display");
    if (!decl) continue;
    for (const selector of rule.selectors) {
      if (PSEUDO_RE.test(selector)) continue;
      for (const el of safeQuery(doc, selector)) {
        const prev = displayOf.get(el);
        if (prev?.important && !decl.important) continue;
        displayOf.set(el, { value: decl.value.trim(), important: decl.important });
      }
    }
  }
  for (const [el, display] of displayOf) if (display.value === "none") el.remove();

  // 2) ::before/::after mit Text zu echten Elementen machen (Deklarationen in Quellreihenfolge).
  const pseudo = new Map<Element, Record<Pseudo, Record<string, string>>>();
  for (const rule of rules) {
    for (const selector of rule.selectors) {
      const m = selector.match(PSEUDO_RE);
      if (!m) continue;
      const which = m[1].toLowerCase() as Pseudo;
      const base = selector.replace(PSEUDO_RE, "").trim() || "*";
      for (const el of safeQuery(doc, base)) {
        if (!el.isConnected) continue;
        const entry = pseudo.get(el) ?? { before: {}, after: {} };
        for (const d of rule.decls) entry[which][d.prop] = d.value;
        pseudo.set(el, entry);
      }
    }
  }
  // Schriftgröße 0 am Element (Trick, um den eigenen Text zu verstecken): letzte passende Regel gewinnt.
  const zeroFont = new Set<Element>();
  for (const rule of rules) {
    const decl = [...rule.decls].reverse().find((d) => d.prop === "font-size");
    if (!decl) continue;
    for (const selector of rule.selectors) {
      if (PSEUDO_RE.test(selector)) continue;
      for (const el of safeQuery(doc, selector)) {
        if (!pseudo.has(el)) continue;
        if (/^0(px|pt|em|rem|%)?$/i.test(decl.value.trim())) zeroFont.add(el);
        else zeroFont.delete(el);
      }
    }
  }
  for (const [el, entry] of pseudo) {
    const hidden = zeroFont.has(el);
    if (hidden) {
      // Der eigene Text ist im Browser unsichtbar; takumi zeigt sonst auch das Kind nicht.
      for (const node of [...el.childNodes]) if (node.nodeType === 3) node.remove();
    }
    for (const which of ["before", "after"] as Pseudo[]) {
      const decls = entry[which];
      const text = decls.content ? parseCssContent(decls.content) : null;
      if (!text) continue;
      const span = doc.createElement("span");
      span.setAttribute("data-pdf-pseudo", which);
      span.textContent = text;
      const style = Object.entries(decls)
        .filter(([prop]) => prop !== "content")
        .map(([prop, value]) => `${prop}: ${value}`);
      if (text.includes("\n") && !("white-space" in decls)) style.push("white-space: pre-line");
      if (hidden && !("display" in decls)) style.push("display: block");
      span.setAttribute("style", style.join("; "));
      if (which === "before") el.insertBefore(span, el.firstChild);
      else el.appendChild(span);
    }
  }

  // Lange Tabellen (mit Kopfzeile) dürfen umbrechen: Chrome ignoriert break-inside: avoid,
  // wenn die Tabelle nicht auf eine Seite passt; takumi schiebt sie sonst ganz auf die nächste.
  for (const table of [...doc.querySelectorAll("table")]) {
    if (!table.querySelector("thead")) continue;
    const style = table.getAttribute("style");
    table.setAttribute("style", [style, "break-inside: auto; page-break-inside: auto"].filter(Boolean).join("; "));
  }

  // 3) Stylesheets neu schreiben: angewendete Pseudo-Regeln und display:none raus, Druckregeln ausgepackt.
  for (const rule of rules) {
    const kept = rule.selectors.filter((s) => !PSEUDO_RE.test(s));
    if (kept.length === 0) {
      rule.node.remove();
      continue;
    }
    rule.node.selector = kept.join(", ");
    // display:none ist durch Entfernen erledigt; Layout-Angaben (grid, flex …) bleiben.
    rule.node.walkDecls(/^display$/i, (decl) => {
      if (decl.value.trim().toLowerCase() === "none") decl.remove();
    });
    // Seitenfüllende Mindesthöhen bilden am Bildschirm ein A4-Blatt nach; im PDF schieben sie
    // den Inhalt über die Druckfläche hinaus (leere Folgeseite, besonders mit Fußzeile).
    rule.node.walkDecls(/^min-height$/i, (decl) => {
      const px = cssLengthPx(decl.value);
      if (px !== null && px >= PAGE_FILLING_MIN_HEIGHT_PX) decl.remove();
    });
    if (!rule.node.nodes?.length) rule.node.remove();
  }
  styleEls.forEach((el, i) => {
    const root = roots[i];
    root.each((node) => {
      if (node.type !== "atrule") return;
      const name = node.name.toLowerCase();
      if (name === "page") node.remove();
      else if (name === "media") {
        // Druckregeln gelten, andere Medien (Bildschirm, schmale Fenster) nicht.
        if (/\bprint\b/i.test(node.params)) node.replaceWith(...(node.nodes ?? []));
        else node.remove();
      }
    });
    el.textContent = root.toString();
  });

  return dom.serialize();
}

/** Lange Tabellen mit Kopfzeile dürfen umbrechen (Kopf wiederholt sich), einzelne Zeilen nicht. */
const CHROME_PRINT_CSS =
  "table:has(> thead){break-inside:auto!important;page-break-inside:auto!important}" +
  "table:has(> thead) > tbody > tr{break-inside:avoid;page-break-inside:avoid}";

/**
 * Für den Druck in Chrome (Gotenberg) reicht wenig: seitenfüllende Mindesthöhen raus (am Bildschirm
 * ein A4-Blatt, im PDF eine leere Folgeseite), und lange Tabellen beginnen nicht erst auf Seite 2.
 */
export function prepareHtmlForChrome(html: string): string {
  const stripped = html.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (whole, open: string, css: string, close: string) => {
    let root: postcss.Root;
    try {
      root = postcss.parse(css);
    } catch {
      return whole;
    }
    let changed = false;
    root.walkDecls(/^min-height$/i, (decl) => {
      const px = cssLengthPx(decl.value);
      if (px !== null && px >= PAGE_FILLING_MIN_HEIGHT_PX) {
        decl.remove();
        changed = true;
      }
    });
    return changed ? `${open}${root.toString()}${close}` : whole;
  });
  const style = `<style data-pdf-print>${CHROME_PRINT_CSS}</style>`;
  return /<\/head>/i.test(stripped) ? stripped.replace(/<\/head>/i, `${style}</head>`) : style + stripped;
}
