/**
 * Rendering der E-Mail-Signatur.
 *
 * Vorlage + Platzhalter-Map + persönlicher Block → fertiges HTML.
 *
 * Reihenfolge ist bewusst: erst den persönlichen Block einsetzen, dann leere
 * Zeilen verwerfen, dann Platzhalter ersetzen (Werte werden dabei escaped),
 * zuletzt sanitisieren.
 *
 * Das Verwerfen passiert VOR dem Einsetzen, und das ist der Kern: eine Zeile
 * wie `<p>Tel. {{user.phone}}</p>` behält nach dem Einsetzen den statischen
 * Text „Tel." und wäre nie „leer". Entschieden wird deshalb anhand der
 * Platzhalter: enthält ein Block mindestens einen Platzhalter und sind alle
 * davon leer, fällt der ganze Block samt Beschriftung weg. Blöcke ohne
 * Platzhalter bleiben immer.
 *
 * Ein *unbekannter* Platzhalter zählt dabei als nicht-leer. Er ist ein Fehler
 * in der Vorlage und darf die Zeile nicht stillschweigend verschwinden lassen;
 * er wird lediglich durch Leerstring ersetzt.
 *
 * Grenze: betrachtet werden nur Blatt-Blöcke — `<p>`/`<div>` ohne verschachtelte
 * Blöcke und `<tr>`, dessen Inhalt nur aus Zellen besteht. Verschachtelte
 * Entfernung wäre ohne echten HTML-Parser unvorhersehbar.
 */

import { stripEmptyImgs } from "@/lib/company/branding-html-image";
import { sanitizeSignatureHtml } from "./signature-sanitize";

export const SIGNATURE_MARKER_ATTR = "data-erp-signature";

const PLACEHOLDER_RE = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;
const PERSONAL_BLOCK_RE = /\{\{\s*personal\.block\s*\}\}/g;
/** Ohne `g`: `test` darf keinen lastIndex mitführen. */
const HAS_PERSONAL_BLOCK_RE = /\{\{\s*personal\.block\s*\}\}/;
const LEAF_BLOCK_RE = /<(p|div|tr)\b[^>]*>([\s\S]*?)<\/\1>/gi;
const BLOCK_TAG_RE = /<(p|div|tr|table|td|th|tbody|thead)\b/i;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function substitutePlaceholders(html: string, placeholders: Record<string, string>): string {
  return html.replace(PLACEHOLDER_RE, (_match, key: string) => escapeHtml(placeholders[key] ?? ""));
}

/**
 * Verwirft Blatt-Blöcke, deren Platzhalter alle leer aufgelöst werden.
 * Wird VOR dem Einsetzen aufgerufen — siehe Modul-Kommentar.
 */
function dropBlocksWithOnlyEmptyPlaceholders(
  html: string,
  placeholders: Record<string, string>,
): string {
  return html.replace(LEAF_BLOCK_RE, (match, _tag: string, inner: string) => {
    // Zellen zaehlen nicht als verschachtelter Block: <tr><td>…</td></tr> ist der Normalfall.
    const withoutCells = inner.replace(/<\/?(td|th)\b[^>]*>/gi, "");
    if (BLOCK_TAG_RE.test(withoutCells)) return match; // kein Blatt — unangetastet lassen

    const keys = [...inner.matchAll(PLACEHOLDER_RE)].map((m) => m[1]);
    if (keys.length === 0) return match; // keine Platzhalter — Block bleibt

    const allEmpty = keys.every((key) => {
      // Unbekannter Schluessel = Vorlagenfehler, nicht "leer".
      if (!(key in placeholders)) return false;
      return placeholders[key].trim() === "";
    });

    return allEmpty ? "" : match;
  });
}

export function renderSignatureHtml(input: {
  templateHtml: string | null;
  personalBlockHtml: string | null;
  placeholders: Record<string, string>;
}): string {
  const template = input.templateHtml?.trim() ?? "";
  const personal = input.personalBlockHtml?.trim() ?? "";

  if (!template && !personal) return "";

  let html: string;
  if (!template) {
    html = personal;
  } else if (HAS_PERSONAL_BLOCK_RE.test(template)) {
    html = template.replace(PERSONAL_BLOCK_RE, personal);
  } else {
    html = template + personal;
  }

  html = dropBlocksWithOnlyEmptyPlaceholders(html, input.placeholders);
  html = substitutePlaceholders(html, input.placeholders);
  html = sanitizeSignatureHtml(html);
  html = stripEmptyImgs(html);

  if (!html.trim()) return "";
  return `<div ${SIGNATURE_MARKER_ATTR}="1">${html}</div>`;
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&nbsp;": " ",
  "&uuml;": "ü",
  "&auml;": "ä",
  "&ouml;": "ö",
  "&Uuml;": "Ü",
  "&Auml;": "Ä",
  "&Ouml;": "Ö",
  "&szlig;": "ß",
};

/** Textvariante für die Zwischenablage und `text/plain`. */
export function signatureHtmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&[a-zA-Z]+;/g, (entity) => ENTITIES[entity] ?? entity)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}
