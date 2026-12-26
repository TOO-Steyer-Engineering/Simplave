import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { prosemirrorJSONToYDoc } from "y-prosemirror";
import { getSchema } from "@tiptap/core";
import {
  applyNoteUpdate,
  deriveNoteText,
  deriveNoteTitle,
  NOTES_YDOC_FIELD,
} from "@/lib/notes/note-content";
import { deriveNoteContent } from "@/lib/notes/note-content.server";
import { notesEditorExtensions } from "@/lib/notes/editor-extensions";

function stateFromJSON(json: unknown): Uint8Array {
  const doc = prosemirrorJSONToYDoc(
    getSchema(notesEditorExtensions()),
    json as never,
    NOTES_YDOC_FIELD,
  );
  return Y.encodeStateAsUpdate(doc);
}

const HELLO = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Baubesprechung" }] },
    { type: "paragraph", content: [{ type: "text", text: "Estrich ab Montag." }] },
  ],
};

// Alle Faelle hier betreffen den TipTap-Altbestand (editor_kind = 'tiptap',
// Migration 20260821100000). Solche Notizen sind nicht mehr bearbeitbar, ihre
// Ableitung muss aber weiter funktionieren: das Wiederherstellen einer alten
// Versionsschnappschusses laeuft durch denselben Pfad.
describe("deriveNoteContent (tiptap-Altbestand)", () => {
  it("erzeugt HTML aus dem Yjs-Zustand", () => {
    const { html } = deriveNoteContent(stateFromJSON(HELLO), "tiptap");
    expect(html).toContain("<h1>Baubesprechung</h1>");
    expect(html).toContain("Estrich ab Montag.");
  });

  it("erzeugt reinen Text ohne Markup", () => {
    const { text } = deriveNoteContent(stateFromJSON(HELLO), "tiptap");
    expect(text).toContain("Baubesprechung");
    expect(text).toContain("Estrich ab Montag.");
    expect(text).not.toContain("<");
  });

  it("liefert leere Werte fuer einen leeren Zustand", () => {
    expect(deriveNoteContent(null, "tiptap")).toEqual({ html: "", text: "" });
    expect(deriveNoteContent(null, "blocksuite")).toEqual({ html: "", text: "" });
  });

  it("behaelt abhakbare Zeilen als Aufgabenliste", () => {
    const state = stateFromJSON({
      type: "doc",
      content: [
        {
          type: "taskList",
          content: [
            {
              type: "taskItem",
              attrs: { checked: true },
              content: [{ type: "paragraph", content: [{ type: "text", text: "Material bestellt" }] }],
            },
          ],
        },
      ],
    });
    const { html } = deriveNoteContent(state, "tiptap");
    expect(html).toContain('data-type="taskList"');
    expect(html).toContain("Material bestellt");
  });
});

describe("deriveNoteContent - Prozess-Hygiene", () => {
  // Frueher installierte note-content.server.ts Domino auf globalThis.
  // Die Ableitung ist inzwischen DOM-frei -- der Test stellt weiterhin
  // sicher, dass kein Aufruf ein globales window/document hinterlaesst
  // (Guards in src/lib/database/browser.ts und config.ts).
  it("hinterlaesst nach jedem Aufruf kein globales window/document", () => {
    expect(typeof (globalThis as { window?: unknown }).window).toBe("undefined");
    expect(typeof (globalThis as { document?: unknown }).document).toBe("undefined");

    const first = deriveNoteContent(stateFromJSON(HELLO), "tiptap").html;
    expect(typeof (globalThis as { window?: unknown }).window).toBe("undefined");
    expect(typeof (globalThis as { document?: unknown }).document).toBe("undefined");

    const second = deriveNoteContent(stateFromJSON(HELLO), "tiptap").html;
    expect(second).toBe(first);
    expect(typeof (globalThis as { window?: unknown }).window).toBe("undefined");
    expect(typeof (globalThis as { document?: unknown }).document).toBe("undefined");
  });
});

describe("deriveNoteText", () => {
  it("erzeugt reinen Text ohne Markup, ganz ohne DOM", () => {
    const text = deriveNoteText(stateFromJSON(HELLO));
    expect(text).toContain("Baubesprechung");
    expect(text).toContain("Estrich ab Montag.");
    expect(text).not.toContain("<");
  });

  it("liefert leeren Text fuer einen leeren Zustand", () => {
    expect(deriveNoteText(null)).toBe("");
  });
});

describe("applyNoteUpdate", () => {
  it("legt aus einem leeren Ausgangszustand einen neuen an", () => {
    const merged = applyNoteUpdate(null, stateFromJSON(HELLO));
    expect(deriveNoteText(merged)).toContain("Baubesprechung");
  });

  it("fuehrt zwei auseinandergelaufene Staende zusammen", () => {
    const base = stateFromJSON(HELLO);

    const a = new Y.Doc();
    Y.applyUpdate(a, base);
    a.getMap("meta").set("von", "A");

    const b = new Y.Doc();
    Y.applyUpdate(b, base);
    b.getMap("meta").set("nach", "B");

    const merged = applyNoteUpdate(
      Y.encodeStateAsUpdate(a),
      Y.encodeStateAsUpdate(b),
    );

    const check = new Y.Doc();
    Y.applyUpdate(check, merged);
    expect(check.getMap("meta").get("von")).toBe("A");
    expect(check.getMap("meta").get("nach")).toBe("B");
  });
});

describe("deriveNoteTitle", () => {
  it("nimmt die erste nichtleere Zeile", () => {
    expect(deriveNoteTitle("\n\nBaubesprechung\nEstrich ab Montag.")).toBe("Baubesprechung");
  });

  it("kuerzt auf die erlaubte Laenge", () => {
    expect(deriveNoteTitle("x".repeat(250))).toHaveLength(200);
  });

  it("liefert einen leeren Titel fuer leeren Text", () => {
    expect(deriveNoteTitle("   \n  ")).toBe("");
  });
});
