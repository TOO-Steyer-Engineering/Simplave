"use client";

/**
 * Nur-Lese-Ansicht fuer Notizen aus dem frueheren TipTap-Editor.
 *
 * Warum es diese Ansicht ueberhaupt gibt: der Inhalt solcher Notizen liegt
 * als y-prosemirror-Fragment in ydoc_state, und der heutige
 * BlockSuite-Editor kann das nicht lesen. Eine automatische Umwandlung waere
 * verlustbehaftet (Tabellen, Aufgabenlisten, eingebettete Bilder) und wurde
 * bewusst nicht beauftragt -- stattdessen wird das serverseitig laengst
 * abgeleitete content_html angezeigt (Migration 20260821100000).
 *
 * Das HTML stammt ausschliesslich aus deriveNoteContent() und ist damit
 * bereits maschinell erzeugt. Trotzdem wird hier ein zweites Mal gefiltert:
 * content_html ist eine gewoehnliche Spalte ohne CHECK-Constraint und liesse
 * sich per direktem Datenbankzugriff beschreiben -- dieselbe Ueberlegung, aus
 * der resolveNoteAttachmentDelivery den mime_type ein zweites Mal klemmt.
 */

import { useMemo } from "react";
import { useI18n } from "@/i18n/I18nProvider";

/**
 * Entfernt alles, was Skript ausfuehren koennte. Bewusst eine Positivliste
 * fuer Elemente und Attribute: was hier nicht steht, verschwindet.
 *
 * Laeuft im Browser mit dem echten DOM-Parser (DOMParser), nicht mit
 * Regulaeren Ausdruecken -- eine Zeichenketten-Filterung an HTML ist
 * erfahrungsgemaess immer umgehbar.
 */
const ALLOWED_TAGS = new Set([
  "P", "BR", "HR", "STRONG", "EM", "S", "U", "CODE", "PRE", "BLOCKQUOTE",
  "H1", "H2", "H3", "H4", "H5", "H6",
  "UL", "OL", "LI", "A", "IMG",
  "TABLE", "THEAD", "TBODY", "TR", "TH", "TD", "FIGURE", "FIGCAPTION", "SPAN", "DIV",
]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  A: new Set(["href", "title"]),
  IMG: new Set(["src", "alt", "title"]),
  LI: new Set(["data-checked", "data-type"]),
  UL: new Set(["data-type"]),
};

function isSafeUrl(value: string, allowRelative: boolean): boolean {
  const trimmed = value.trim();
  if (allowRelative && trimmed.startsWith("/")) return true;
  return /^(https?:|mailto:)/i.test(trimmed);
}

function sanitize(html: string): string {
  const parsed = new DOMParser().parseFromString(html, "text/html");

  const walker = parsed.createTreeWalker(parsed.body, NodeFilter.SHOW_ELEMENT);
  const doomed: Element[] = [];

  while (walker.nextNode()) {
    const element = walker.currentNode as Element;

    if (!ALLOWED_TAGS.has(element.tagName)) {
      doomed.push(element);
      continue;
    }

    const allowed = ALLOWED_ATTRS[element.tagName] ?? new Set<string>();
    for (const attr of [...element.attributes]) {
      if (!allowed.has(attr.name)) {
        element.removeAttribute(attr.name);
        continue;
      }
      // Bilder duerfen relativ bleiben: sie zeigen auf die
      // rechtepruefende Anhang-Route (/api/notes/attachments/...).
      const relativeOk = element.tagName === "IMG";
      if ((attr.name === "href" || attr.name === "src") && !isSafeUrl(attr.value, relativeOk)) {
        element.removeAttribute(attr.name);
      }
    }

    if (element.tagName === "A") {
      element.setAttribute("rel", "noopener noreferrer");
      element.setAttribute("target", "_blank");
    }
  }

  // Nicht erlaubte Elemente durch ihren Textinhalt ersetzen statt sie samt
  // Inhalt zu loeschen -- ein unbekannter Wrapper darf keinen Absatz
  // verschlucken.
  for (const element of doomed) {
    element.replaceWith(...element.childNodes);
  }

  return parsed.body.innerHTML;
}

export function LegacyNoteContent({ html }: { html: string }) {
  const { t } = useI18n();
  const safeHtml = useMemo(() => (html ? sanitize(html) : ""), [html]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="border-b border-[var(--shell-border-subtle)] px-3 py-2 text-xs text-muted-foreground">
        {t("notes.editor.legacyReadOnly")}
      </p>
      {safeHtml ? (
        <div
          className="notes-editor-content max-w-none min-h-0 flex-1 overflow-y-auto"
          // Der Inhalt ist serverseitig erzeugt UND oben ein zweites Mal
          // gefiltert (siehe Kopfkommentar).
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />
      ) : (
        <p className="p-3 text-sm text-muted-foreground">{t("notes.editor.legacyEmpty")}</p>
      )}
    </div>
  );
}
