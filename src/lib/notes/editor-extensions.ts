/**
 * Die eine TipTap-Erweiterungsliste des Notiz-Editors.
 *
 * Wird im Browser fuer den Editor und auf dem Server fuer die Ableitung von
 * HTML und Suchtext verwendet. Zwei getrennte Listen wuerden auseinanderlaufen
 * und zu Inhalten fuehren, die der Server anders liest als der Browser.
 */
import type { Extensions } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { TaskItem, TaskList } from "@tiptap/extension-list";

export function notesEditorExtensions(placeholder?: string): Extensions {
  return [
    // @tiptap/starter-kit registriert seit v3 eine eigene Link-Erweiterung.
    // Die wird hier abgeschaltet, damit unsere eigene Konfiguration
    // (openOnClick: false) nicht doppelt und widerspruechlich registriert wird.
    StarterKit.configure({ link: false }),
    Link.configure({ openOnClick: false }),
    Image,
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    TaskList,
    TaskItem.configure({ nested: true }),
    ...(placeholder
      ? [Placeholder.configure({ placeholder })]
      : []),
  ];
}
