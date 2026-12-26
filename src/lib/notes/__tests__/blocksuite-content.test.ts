/**
 * Prueft die Ableitung von HTML/Suchtext aus einem BlockSuite-Blockbaum.
 *
 * Die Bausteine hier werden bewusst mit NACKTEM Yjs erzeugt, nicht ueber
 * @blocksuite/store: der Produktionscode liest die Yjs-Struktur ebenfalls
 * direkt (siehe Kopfkommentar in blocksuite-content.ts), und ein Import der
 * echten Bibliothek zoege Lit-Web-Components samt DOM-Erwartung in den
 * Testlauf. Die hier nachgebaute Struktur ist gegen BlockSuite 0.19.5
 * verifiziert -- ein echtes Dokument wurde erzeugt und seine Yjs-Form
 * ausgelesen.
 */
import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import {
  BLOCKSUITE_BLOCKS_FIELD,
  deriveBlockSuiteHtml,
  deriveBlockSuiteText,
  blockSuiteStateFromPlainText,
  blockSuiteStateHasPageRoot,
  looksLikeBlockSuiteState,
  upgradeBlockSuiteFlavourVersionsInDoc,
} from "@/lib/notes/blocksuite-content";
import { applyNoteUpdate } from "@/lib/notes/note-content";
import { deriveNoteContent } from "@/lib/notes/note-content.server";

type BlockSpec = {
  id: string;
  flavour: string;
  children?: string[];
  text?: string | Array<{ insert: string; attributes?: Record<string, unknown> }>;
  props?: Record<string, unknown>;
};

/** Baut denselben Aufbau, den BlockSuite in spaceDoc anlegt. */
function stateFromBlocks(specs: BlockSpec[]): Uint8Array {
  const doc = new Y.Doc();
  const blocks = doc.getMap(BLOCKSUITE_BLOCKS_FIELD);

  doc.transact(() => {
    for (const spec of specs) {
      const block = new Y.Map();
      blocks.set(spec.id, block);
      block.set("sys:id", spec.id);
      block.set("sys:flavour", spec.flavour);
      block.set("sys:version", 1);

      const children = new Y.Array<string>();
      children.push(spec.children ?? []);
      block.set("sys:children", children);

      if (spec.text !== undefined) {
        const text = new Y.Text();
        if (typeof spec.text === "string") {
          text.insert(0, spec.text);
        } else {
          for (const delta of spec.text) {
            text.insert(text.length, delta.insert, delta.attributes);
          }
        }
        block.set("prop:text", text);
      }

      for (const [key, value] of Object.entries(spec.props ?? {})) {
        block.set(`prop:${key}`, value);
      }
    }
  });

  return Y.encodeStateAsUpdate(doc);
}

/** Das uebliche Geruest: page → note → Inhaltsbloecke. */
function page(content: BlockSpec[]): Uint8Array {
  return stateFromBlocks([
    { id: "page", flavour: "affine:page", children: ["surface", "note"] },
    { id: "surface", flavour: "affine:surface" },
    { id: "note", flavour: "affine:note", children: content.map((c) => c.id) },
    ...content,
  ]);
}

describe("deriveBlockSuiteHtml", () => {
  it("erzeugt Ueberschriften und Absaetze", () => {
    const html = deriveBlockSuiteHtml(
      page([
        { id: "a", flavour: "affine:paragraph", text: "Baubesprechung", props: { type: "h1" } },
        { id: "b", flavour: "affine:paragraph", text: "Estrich ab Montag.", props: { type: "text" } },
      ]),
    );
    expect(html).toContain("<h1>Baubesprechung</h1>");
    expect(html).toContain("<p>Estrich ab Montag.</p>");
  });

  it("fasst aufeinanderfolgende Listenpunkte zu EINER Liste zusammen", () => {
    // BlockSuite legt jeden Punkt als eigenen Geschwisterblock ab -- ohne
    // Gruppierung entstuende pro Punkt ein eigenes <ul>.
    const html = deriveBlockSuiteHtml(
      page([
        { id: "a", flavour: "affine:list", text: "Erstens", props: { type: "bulleted" } },
        { id: "b", flavour: "affine:list", text: "Zweitens", props: { type: "bulleted" } },
      ]),
    );
    expect(html).toBe("<ul><li>Erstens</li><li>Zweitens</li></ul>");
  });

  it("trennt Aufzaehlung und nummerierte Liste", () => {
    const html = deriveBlockSuiteHtml(
      page([
        { id: "a", flavour: "affine:list", text: "Punkt", props: { type: "bulleted" } },
        { id: "b", flavour: "affine:list", text: "Eins", props: { type: "numbered" } },
      ]),
    );
    expect(html).toBe("<ul><li>Punkt</li></ul><ol><li>Eins</li></ol>");
  });

  it("behaelt den Haken einer Aufgabe", () => {
    const html = deriveBlockSuiteHtml(
      page([
        {
          id: "a",
          flavour: "affine:list",
          text: "Material bestellt",
          props: { type: "todo", checked: true },
        },
      ]),
    );
    expect(html).toContain('data-type="taskList"');
    expect(html).toContain('data-checked="true"');
    expect(html).toContain("Material bestellt");
  });

  it("setzt Textauszeichnungen um", () => {
    const html = deriveBlockSuiteHtml(
      page([
        {
          id: "a",
          flavour: "affine:paragraph",
          text: [
            { insert: "fett", attributes: { bold: true } },
            { insert: " und " },
            { insert: "kursiv", attributes: { italic: true } },
          ],
        },
      ]),
    );
    expect(html).toContain("<strong>fett</strong>");
    expect(html).toContain("<em>kursiv</em>");
  });

  it("maskiert HTML im Text", () => {
    const html = deriveBlockSuiteHtml(
      page([{ id: "a", flavour: "affine:paragraph", text: "<script>alert(1)</script>" }]),
    );
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("verwirft Links mit gefaehrlichem Schema", () => {
    const html = deriveBlockSuiteHtml(
      page([
        {
          id: "a",
          flavour: "affine:paragraph",
          text: [{ insert: "klick", attributes: { link: "javascript:alert(1)" } }],
        },
      ]),
    );
    expect(html).not.toContain("javascript:");
    expect(html).toContain("klick");
  });

  it("behaelt gewoehnliche Links", () => {
    const html = deriveBlockSuiteHtml(
      page([
        {
          id: "a",
          flavour: "affine:paragraph",
          text: [{ insert: "EasyERP", attributes: { link: "https://example.com" } }],
        },
      ]),
    );
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("gibt Codebloecke unveraendert als Text aus", () => {
    const html = deriveBlockSuiteHtml(
      page([
        { id: "a", flavour: "affine:code", text: "const a = 1 < 2;", props: { language: "ts" } },
      ]),
    );
    expect(html).toContain('<pre><code class="language-ts">');
    expect(html).toContain("const a = 1 &lt; 2;");
  });

  it("ueberspringt die Canvas-Flaeche", () => {
    const html = deriveBlockSuiteHtml(
      page([{ id: "a", flavour: "affine:paragraph", text: "Sichtbar" }]),
    );
    expect(html).toBe("<p>Sichtbar</p>");
  });

  it("ueberspringt Notizbloecke, die nur auf dem Whiteboard liegen", () => {
    const state = stateFromBlocks([
      { id: "page", flavour: "affine:page", children: ["doc", "canvas"] },
      { id: "doc", flavour: "affine:note", children: ["a"] },
      { id: "a", flavour: "affine:paragraph", text: "Im Dokument" },
      {
        id: "canvas",
        flavour: "affine:note",
        children: ["b"],
        props: { displayMode: "edgeless" },
      },
      { id: "b", flavour: "affine:paragraph", text: "Nur auf dem Whiteboard" },
    ]);
    const html = deriveBlockSuiteHtml(state);
    expect(html).toContain("Im Dokument");
    expect(html).not.toContain("Nur auf dem Whiteboard");
  });

  it("laeuft bei einem zyklischen Baum nicht endlos", () => {
    // sys:children ist eine freie Id-Liste ohne Datenbank-Constraint.
    const state = stateFromBlocks([
      { id: "page", flavour: "affine:page", children: ["note"] },
      { id: "note", flavour: "affine:note", children: ["a"] },
      { id: "a", flavour: "affine:paragraph", text: "Schleife", children: ["note"] },
    ]);
    expect(() => deriveBlockSuiteHtml(state)).not.toThrow();
    expect(deriveBlockSuiteHtml(state)).toContain("Schleife");
  });

  it("liefert leeres HTML fuer einen leeren Zustand", () => {
    expect(deriveBlockSuiteHtml(null)).toBe("");
    expect(deriveBlockSuiteHtml(new Uint8Array())).toBe("");
  });
});

describe("deriveBlockSuiteText", () => {
  it("liefert eine Zeile je Block, ganz ohne Markup", () => {
    const text = deriveBlockSuiteText(
      page([
        { id: "a", flavour: "affine:paragraph", text: "Baubesprechung", props: { type: "h1" } },
        { id: "b", flavour: "affine:paragraph", text: "Estrich ab Montag." },
      ]),
    );
    expect(text).toBe("Baubesprechung\nEstrich ab Montag.");
    expect(text).not.toContain("<");
  });

  it("liefert leeren Text fuer einen leeren Zustand", () => {
    expect(deriveBlockSuiteText(null)).toBe("");
  });
});

describe("looksLikeBlockSuiteState", () => {
  it("erkennt einen BlockSuite-Zustand", () => {
    expect(looksLikeBlockSuiteState(page([]))).toBe(true);
  });

  it("erkennt einen leeren Zustand nicht als BlockSuite", () => {
    expect(looksLikeBlockSuiteState(null)).toBe(false);
  });
});

describe("blockSuiteStateHasPageRoot", () => {
  it("erkennt die Seitenwurzel eines echten Blockbaums", () => {
    expect(blockSuiteStateHasPageRoot(blockSuiteStateFromPlainText("Hallo"))).toBe(true);
  });

  it("lehnt leere und wurzellose Staende ab", () => {
    expect(blockSuiteStateHasPageRoot(null)).toBe(false);
    expect(blockSuiteStateHasPageRoot(Y.encodeStateAsUpdate(new Y.Doc()))).toBe(false);
  });

  it("ein Delta ohne Basisbaum ergibt keine Seitenwurzel", () => {
    // Genau der Persist-Fehler: Client baut den Baum, markiert ihn als
    // synchron und schickt nur die Differenz. Server startet bei null.
    const full = blockSuiteStateFromPlainText("Hallo");
    const live = new Y.Doc();
    Y.applyUpdate(live, full);
    const diff = Y.encodeStateAsUpdate(live, Y.encodeStateVector(live));
    const merged = applyNoteUpdate(null, diff);
    expect(blockSuiteStateHasPageRoot(merged)).toBe(false);
  });

  it("ein vollstaendiger Baum heilt einen wurzellosen Serverstand", () => {
    const empty = Y.encodeStateAsUpdate(new Y.Doc());
    const full = blockSuiteStateFromPlainText("Hallo");
    expect(blockSuiteStateHasPageRoot(applyNoteUpdate(empty, full))).toBe(true);
  });
});

describe("blockSuiteStateFromPlainText", () => {
  it("legt den Mindestbaum an, den der Page-Editor erwartet", () => {
    const state = blockSuiteStateFromPlainText("");
    expect(looksLikeBlockSuiteState(state)).toBe(true);
    expect(deriveBlockSuiteHtml(state)).toBe("<p></p>");
  });

  it("schreibt die Schema-Versionen, die BlockSuite 0.19.5 verlangt", () => {
    // affine:page erwartet Version 2 — Version 1 zeigt im Editor
    // "Version mismatch for block page, expected 2, actual 1" und bricht ab.
    const state = blockSuiteStateFromPlainText("Hallo");
    const doc = new Y.Doc();
    Y.applyUpdate(doc, state);
    const blocks = doc.getMap(BLOCKSUITE_BLOCKS_FIELD);
    const flavourVersion = (id: string) => {
      const block = blocks.get(id) as Y.Map<unknown>;
      return { flavour: block.get("sys:flavour"), version: block.get("sys:version") };
    };
    expect(flavourVersion("page")).toEqual({ flavour: "affine:page", version: 2 });
    expect(flavourVersion("surface")).toEqual({ flavour: "affine:surface", version: 5 });
    expect(flavourVersion("note")).toEqual({ flavour: "affine:note", version: 1 });
    expect(flavourVersion("p0")).toEqual({ flavour: "affine:paragraph", version: 1 });
  });

  it("hebt eine alte page-Version 1 auf 2, ohne den Text anzufassen", () => {
    const stale = page([{ id: "a", flavour: "affine:paragraph", text: "Alt" }]);
    const doc = new Y.Doc();
    Y.applyUpdate(doc, stale);
    const pageBlock = doc.getMap(BLOCKSUITE_BLOCKS_FIELD).get("page") as Y.Map<unknown>;
    expect(pageBlock.get("sys:version")).toBe(1);

    expect(upgradeBlockSuiteFlavourVersionsInDoc(doc)).toBe(true);
    expect(pageBlock.get("sys:version")).toBe(2);
    expect(deriveBlockSuiteText(Y.encodeStateAsUpdate(doc))).toBe("Alt");
  });

  it("macht aus jeder Textzeile einen Absatz -- ohne Markup zu erfinden", () => {
    const state = blockSuiteStateFromPlainText("Baubesprechung\nEstrich ab Montag.");
    expect(deriveBlockSuiteHtml(state)).toBe(
      "<p>Baubesprechung</p><p>Estrich ab Montag.</p>",
    );
    expect(deriveBlockSuiteText(state)).toBe("Baubesprechung\nEstrich ab Montag.");
  });
});

describe("deriveNoteContent mit editor_kind blocksuite", () => {
  it("waehlt die BlockSuite-Ableitung", () => {
    const state = page([{ id: "a", flavour: "affine:paragraph", text: "Aus BlockSuite" }]);
    const { html, text } = deriveNoteContent(state, "blocksuite");
    expect(html).toBe("<p>Aus BlockSuite</p>");
    expect(text).toBe("Aus BlockSuite");
  });

  it("laesst den Serverprozess ohne globales window/document zurueck", () => {
    // Gleiche Wache wie fuer die TipTap-Ableitung: die Guards in
    // src/lib/database/browser.ts pruefen genau darauf.
    const state = page([{ id: "a", flavour: "affine:paragraph", text: "Ohne DOM" }]);
    deriveNoteContent(state, "blocksuite");
    expect(typeof (globalThis as { window?: unknown }).window).toBe("undefined");
    expect(typeof (globalThis as { document?: unknown }).document).toBe("undefined");
  });
});
