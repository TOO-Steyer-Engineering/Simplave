/**
 * Allowlist-Sanitizing für Signatur-HTML.
 *
 * Signatur-Markup stammt aus Benutzerhand (Firmenvorlage vom Admin,
 * Zusatzblock von jedem Benutzer) und landet in ausgehenden Mails sowie im
 * tiptap-Editor. Sanitisiert wird beim Speichern UND beim Rendern —
 * Altbestand in der DB darf nicht auf früheres Vertrauen bauen.
 *
 * Die Allowlist ist auf mailtaugliches Markup beschränkt: Outlook-Desktop
 * rendert mit der Word-Engine, deshalb bleiben Tabellen, inline styles und
 * die klassischen Layout-Attribute erlaubt.
 */

import sanitizeHtml from "sanitize-html";

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "table",
    "thead",
    "tbody",
    "tr",
    "td",
    "th",
    "p",
    "div",
    "span",
    "a",
    "img",
    "br",
    "hr",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "font",
  ],
  allowedAttributes: {
    "*": ["style", "align", "valign", "width", "height", "bgcolor", "class"],
    a: ["href", "target", "rel", "style"],
    img: ["src", "alt", "width", "height", "style", "border"],
    table: ["cellpadding", "cellspacing", "border", "width", "style", "align"],
    td: ["colspan", "rowspan", "width", "height", "style", "align", "valign"],
    th: ["colspan", "rowspan", "width", "height", "style", "align", "valign"],
    font: ["color", "face", "size"],
  },
  // mailto und tel gehoeren in eine Signatur; javascript: nicht.
  allowedSchemes: ["http", "https", "mailto", "tel", "cid"],
  allowedSchemesByTag: { img: ["http", "https", "cid", "data"] },
  disallowedTagsMode: "discard",
};

export function sanitizeSignatureHtml(html: string): string {
  if (!html) return "";
  return sanitizeHtml(html, OPTIONS);
}
