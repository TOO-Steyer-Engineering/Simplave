/*
 * HTML-Dokumentvorlagen mit Platzhaltern (Teilmenge von Mustache):
 *   {{name}}, {{kunde.name}}         Wert (immer HTML-maskiert)
 *   {{#positionen}}…{{/positionen}}  Liste wiederholen bzw. Block nur, wenn Wert vorhanden
 *   {{^positionen}}…{{/positionen}}  Block nur, wenn leer/fehlend
 *   {{.}}                            aktueller Listeneintrag (bei Listen aus Texten)
 * Rohes HTML über Werte gibt es bewusst nicht.
 */

export const MAX_TEMPLATE_BYTES = 2_000_000;

const TAG_RE = /\{\{\s*([#^/]?)\s*([A-Za-z0-9_.\-]+|\.)\s*\}\}/gu;

/** Was in einer Vorlage nicht erlaubt ist (Skripte, fremde Dateien, eingebettete Seiten). */
const FORBIDDEN: { re: RegExp; reason: string }[] = [
  { re: /<script\b/iu, reason: "scripts (<script>)" },
  { re: /\son[a-z]+\s*=/iu, reason: "event handlers (on…=)" },
  { re: /javascript:/iu, reason: "javascript: links" },
  { re: /<(iframe|frame|frameset|object|embed|applet|base|link|form)\b/iu, reason: "embedded pages, forms or external resources (<iframe>, <link>, <form>, …)" },
  { re: /<meta[^>]+http-equiv/iu, reason: "<meta http-equiv>" },
  { re: /@import\b/iu, reason: "CSS @import" },
  { re: /url\(\s*['"]?\s*(https?:|\/\/)/iu, reason: "external CSS url()" },
  { re: /\s(src|href|srcset|poster|data)\s*=\s*['"]?\s*(https?:|\/\/)/iu, reason: "external files (http links in src/href); embed images as data: URIs" },
];

export type TemplateCheck = { ok: true; placeholders: string[] } | { ok: false; error: string };

export function checkTemplateHtml(html: string): TemplateCheck {
  if (!html.trim()) return { ok: false, error: "The template is empty." };
  if (new TextEncoder().encode(html).byteLength > MAX_TEMPLATE_BYTES) {
    return { ok: false, error: "The template is larger than 2 MB. Use smaller embedded images." };
  }
  for (const { re, reason } of FORBIDDEN) {
    if (re.test(html)) return { ok: false, error: `Templates may not contain ${reason}. Use plain HTML with inline CSS.` };
  }
  try {
    parse(html);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  return { ok: true, placeholders: templatePlaceholders(html) };
}

/** Alle Platzhalter- und Listennamen in Reihenfolge des ersten Auftretens. */
export function templatePlaceholders(html: string): string[] {
  const seen = new Set<string>();
  for (const m of html.matchAll(TAG_RE)) {
    if (m[1] === "/" || m[2] === ".") continue;
    seen.add(m[2]);
  }
  return [...seen];
}

type Node =
  | { type: "text"; value: string }
  | { type: "var"; name: string }
  | { type: "section"; name: string; inverted: boolean; children: Node[] };

function parse(html: string): Node[] {
  const root: Node[] = [];
  const stack: { name: string; children: Node[] }[] = [{ name: "", children: root }];
  let last = 0;
  for (const m of html.matchAll(TAG_RE)) {
    const idx = m.index ?? 0;
    const top = stack[stack.length - 1];
    if (idx > last) top.children.push({ type: "text", value: html.slice(last, idx) });
    last = idx + m[0].length;
    const [, kind, name] = m;
    if (kind === "#" || kind === "^") {
      const node: Node = { type: "section", name, inverted: kind === "^", children: [] };
      top.children.push(node);
      stack.push({ name, children: node.children });
    } else if (kind === "/") {
      if (stack.length === 1 || top.name !== name) throw new Error(`Placeholder block {{/${name}}} does not match an open {{#${name}}}.`);
      stack.pop();
    } else {
      top.children.push({ type: "var", name });
    }
  }
  if (stack.length > 1) throw new Error(`Placeholder block {{#${stack[stack.length - 1].name}}} is not closed.`);
  if (last < html.length) root.push({ type: "text", value: html.slice(last) });
  return root;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/gu, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

const MISSING = Symbol("missing");

function lookup(stack: unknown[], name: string): unknown {
  if (name === ".") return stack[stack.length - 1];
  const parts = name.split(".");
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    const ctx = stack[i];
    if (ctx && typeof ctx === "object" && parts[0] in (ctx as Record<string, unknown>)) {
      let value: unknown = ctx;
      for (const p of parts) {
        if (value && typeof value === "object" && p in (value as Record<string, unknown>)) value = (value as Record<string, unknown>)[p];
        else return MISSING;
      }
      return value;
    }
  }
  return MISSING;
}

function isEmpty(value: unknown): boolean {
  return value === MISSING || value === null || value === undefined || value === false || value === "" || (Array.isArray(value) && value.length === 0);
}

function renderNodes(nodes: Node[], stack: unknown[], missing: Set<string>): string {
  let out = "";
  for (const node of nodes) {
    if (node.type === "text") out += node.value;
    else if (node.type === "var") {
      const value = lookup(stack, node.name);
      if (value === MISSING || value === null || value === undefined) {
        missing.add(node.name);
        continue;
      }
      out += escapeHtml(typeof value === "object" ? JSON.stringify(value) : String(value));
    } else {
      const value = lookup(stack, node.name);
      if (node.inverted) {
        if (isEmpty(value)) out += renderNodes(node.children, stack, missing);
        continue;
      }
      if (value === MISSING) missing.add(node.name);
      if (isEmpty(value)) continue;
      if (Array.isArray(value)) for (const item of value) out += renderNodes(node.children, [...stack, item], missing);
      else out += renderNodes(node.children, typeof value === "object" ? [...stack, value] : stack, missing);
    }
  }
  return out;
}

/** Füllt die Vorlage. Fehlende Werte bleiben leer und werden gemeldet. */
export function renderTemplate(html: string, values: Record<string, unknown>): { html: string; missing: string[] } {
  const missing = new Set<string>();
  const out = renderNodes(parse(html), [values], missing);
  return { html: out, missing: [...missing] };
}

/**
 * Sperrt beim Drucken alles Nachladen und alle Skripte (Content-Security-Policy), damit eine
 * Vorlage den Druck-Chrome nicht ins Netz oder an interne Dienste schicken kann.
 */
export const PRINT_CSP =
  "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; script-src 'none'";

export function withPrintCsp(html: string): string {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${PRINT_CSP}">`;
  const head = /<head\b[^>]*>/iu.exec(html);
  if (head) return html.slice(0, head.index + head[0].length) + meta + html.slice(head.index + head[0].length);
  const root = /<html\b[^>]*>/iu.exec(html);
  if (root) return html.slice(0, root.index + root[0].length) + `<head>${meta}</head>` + html.slice(root.index + root[0].length);
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${meta}</head><body>${html}</body></html>`;
}

/** Dateiname für das PDF: lesbar, ohne Pfadzeichen. */
export function templatePdfFileName(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[^\w\s.-]/gu, "")
    .trim()
    .replace(/\s+/gu, "_")
    .replace(/^[._-]+/u, "")
    .slice(0, 100);
  return `${base || "Dokument"}.pdf`;
}
