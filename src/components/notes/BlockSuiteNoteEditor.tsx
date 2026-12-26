"use client";

/**
 * Der BlockSuite-Page-Editor als React-Komponente.
 *
 * BlockSuite ist eine Sammlung von Web-Components (Lit), kein React-Baum --
 * die Anbindung besteht deshalb aus genau drei Dingen: das Element erzeugen,
 * es in einen Container haengen, und beim Abhaengen wieder aufraeumen. React
 * rendert hier nur den Container; alles darin gehoert BlockSuite.
 *
 * Warum ausschliesslich dynamisch importiert (siehe auch NoteEditor.tsx, das
 * diese Datei per next/dynamic mit ssr:false laedt): die Pakete greifen beim
 * blossen Laden auf `customElements`, `window` und `document` zu. Ein
 * statischer Import wuerde schon das Server-Rendering der Notizseite
 * zerlegen -- und die ~2 MB Editor-Code in das Bundle jeder Seite ziehen,
 * statt nur in das der Notizen.
 *
 * Der Yjs-Zustand gehoert bewusst NICHT dieser Komponente: sie hydriert ihn
 * aus `initialYdocState`, meldet den entstandenen Y.Doc per `onDocReady` nach
 * oben und ruft bei jeder Aenderung `onChange`. Speichern, Entprellen und
 * Zustandsvektor-Buchhaltung bleiben in NoteEditor.tsx -- an genau der
 * Stelle, an der sie auch fuer den frueheren TipTap-Editor lagen.
 */

import { useEffect, useRef, useState } from "react";
import * as Y from "yjs";
import { useI18n } from "@/i18n/I18nProvider";
import { createNotesBlobSource } from "@/lib/notes/blocksuite-blob-source";
import {
  blockSuiteStateHasPageRoot,
  upgradeBlockSuiteFlavourVersionsInDoc,
} from "@/lib/notes/blocksuite-content";
import { applyBlockSuiteUiLocale } from "@/lib/notes/blocksuite-ui-i18n";
import { decodeYdocState } from "@/lib/notes/ydoc-transport";
// BlockSuite-Design-Tokens. Ohne dieses Stylesheet bleiben Slash-Menue,
// Formatleiste und Bloecke ungestylt bzw. unsichtbar -- das offizielle
// Playground laedt dieselbe Datei vor dem ersten PageEditor.
import "@toeverything/theme/style.css";

/**
 * `effects()` ruft customElements.define() fuer jedes Editor-Element auf.
 * Ein zweiter Aufruf wirft ("name already used") -- beim Wechsel zwischen
 * zwei Notizen wird diese Komponente aber neu gemountet. Deshalb ein
 * modulweiter Merker: die Registrierung gilt fuer das Dokument, nicht fuer
 * die Komponenteninstanz.
 */
let customElementsRegistered = false;

type PageEditorElement = HTMLElement & {
  doc: unknown;
  std?: unknown;
  hasViewport: boolean;
  updateComplete: Promise<boolean>;
};

type BlockSuiteModules = {
  PageEditor: new () => PageEditorElement;
  DocCollection: new (options: Record<string, unknown>) => {
    meta: { initialize: () => void };
    createDoc: (options: { id: string }) => BlockSuiteDoc;
  };
  Schema: new () => { register: (schemas: unknown) => unknown };
  Text: new (value?: string) => unknown;
  AffineSchemas: unknown;
};

type BlockSuiteDoc = {
  spaceDoc: Y.Doc;
  root: unknown;
  load: (init?: () => void) => void;
  addBlock: (flavour: string, props?: Record<string, unknown>, parent?: string) => string;
  clear: () => void;
  blockCollection: unknown;
  awarenessStore: { setReadonly: (collection: unknown, value: boolean) => void };
};

function initEmptyPage(
  doc: BlockSuiteDoc,
  Text: BlockSuiteModules["Text"],
): void {
  const pageId = doc.addBlock("affine:page", { title: new Text("") });
  doc.addBlock("affine:surface", {}, pageId);
  const noteBlockId = doc.addBlock("affine:note", {}, pageId);
  doc.addBlock("affine:paragraph", {}, noteBlockId);
}

async function loadBlockSuite(): Promise<BlockSuiteModules> {
  const [presets, blocks, store, presetEffects, blocksEffects] = await Promise.all([
    import("@blocksuite/presets"),
    import("@blocksuite/blocks"),
    import("@blocksuite/store"),
    import("@blocksuite/presets/effects"),
    import("@blocksuite/blocks/effects"),
  ]);

  if (!customElementsRegistered) {
    customElementsRegistered = true;
    // Reihenfolge wie im offiziellen Playground (blocksuite 0.19.5):
    // zuerst die Block-/Widget-Elemente (Absatz, Slash-Menue, Formatleiste,
    // Seitenwurzel), danach page-editor selbst. Nur presets.effects()
    // registriert den leeren Host -- ohne blocks.effects() fehlt der
    // gesamte Blockeditor.
    blocksEffects.effects();
    presetEffects.effects();
  }

  return {
    PageEditor: presets.PageEditor as unknown as BlockSuiteModules["PageEditor"],
    DocCollection: store.DocCollection as unknown as BlockSuiteModules["DocCollection"],
    Schema: store.Schema as unknown as BlockSuiteModules["Schema"],
    Text: store.Text as unknown as BlockSuiteModules["Text"],
    AffineSchemas: blocks.AffineSchemas,
  };
}

export function BlockSuiteNoteEditor({
  noteId,
  initialYdocState,
  canWrite,
  onDocReady,
  onChange,
}: {
  noteId: string;
  /** Roher Postgres-bytea-Wert, siehe NoteRow.ydoc_state. */
  initialYdocState: string | null;
  canWrite: boolean;
  /**
   * Meldet den hydrierten Y.Doc nach oben. `hydratedFromServer` sagt, ob
   * der Blockbaum schon auf dem Server lag -- nur dann darf persist() ein
   * Delta schicken. Ein lokal frisch angelegter Baum muss einmal komplett
   * hoch, sonst speichert der Server ein leeres Y.Doc ohne Seitenwurzel.
   */
  onDocReady: (doc: Y.Doc | null, meta?: { hydratedFromServer: boolean }) => void;
  /** Bei jeder inhaltlichen Aenderung -- loest oben das entprellte Speichern aus. */
  onChange: () => void;
}) {
  const { t, locale } = useI18n();
  const tRef = useRef(t);
  tRef.current = t;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  // Ueber Refs statt ueber die Effekt-Abhaengigkeiten: beide Rueckrufe
  // aendern bei jedem Rendern der Elternkomponente ihre Identitaet. Haetten
  // sie in der Abhaengigkeitsliste gestanden, wuerde der Editor bei jedem
  // Tastendruck neu aufgebaut.
  const onDocReadyRef = useRef(onDocReady);
  const onChangeRef = useRef(onChange);
  onDocReadyRef.current = onDocReady;
  onChangeRef.current = onChange;

  // Nur beim Notizwechsel hydrieren. Autosave schreibt ydoc_state zurueck
  // in die Seite -- stünde der Wert in den Effekt-Abhaengigkeiten, wuerde
  // der Editor alle zwei Sekunden neu aufgebaut und der Cursor springt
  // an den Anfang.
  const hydrateStateRef = useRef(initialYdocState);
  const lastNoteIdRef = useRef(noteId);
  if (lastNoteIdRef.current !== noteId) {
    lastNoteIdRef.current = noteId;
    hydrateStateRef.current = initialYdocState;
  }

  useEffect(() => {
    let disposed = false;
    let editorElement: PageEditorElement | null = null;
    let spaceDoc: Y.Doc | null = null;
    let updateHandler: ((update: Uint8Array, origin: unknown) => void) | null = null;

    // Einmal festhalten statt im Aufraeumen erneut aus dem Ref zu lesen: bis
    // das Aufraeumen laeuft, kann containerRef.current bereits auf einen
    // anderen (oder gar keinen) Knoten zeigen.
    const container = containerRef.current;

    void (async () => {
      try {
        const modules = await loadBlockSuite();
        if (disposed) return;

        const { PageEditor, DocCollection, Schema, Text, AffineSchemas } = modules;

        const schema = new Schema();
        schema.register(AffineSchemas);

        const collection = new DocCollection({
          schema,
          id: `notes-${noteId}`,
          blobSources: { main: createNotesBlobSource(noteId, canWrite) },
        });
        collection.meta.initialize();

        const doc = collection.createDoc({ id: noteId });
        spaceDoc = doc.spaceDoc;

        // Erst load() (Observer an _yBlocks), dann den Stand einspielen --
        // so entstehen die Modelle, aus denen doc.root kommt. applyUpdate
        // vorher kann die Bloecke in Yjs ablegen, ohne dass _onBlockAdded
        // laeuft, wenn der Subdoc-Load den Stand danach verwirft.
        doc.load();

        const bytes = decodeYdocState(hydrateStateRef.current);
        const hasServerPage = Boolean(bytes && blockSuiteStateHasPageRoot(bytes));
        if (hasServerPage && bytes) {
          Y.applyUpdate(spaceDoc, bytes);
          // Convertierte Altnotizen lagen mit page-Version 1 in der DB;
          // der Editor 0.19.5 erwartet 2 und wirft sonst beim Rendern.
          upgradeBlockSuiteFlavourVersionsInDoc(spaceDoc);
        }

        const hydratedFromServer = Boolean(doc.root);
        if (!doc.root) {
          // Kaputter oder leerer Stand (reines Delta ohne Basisbaum,
          // TipTap-Bytes, leeres Y.Doc): Mindestbaum lokal anlegen statt
          // den Editor mit "keine Seitenwurzel" aufzugeben.
          if (spaceDoc.getMap("blocks").size > 0) {
            doc.clear();
          }
          initEmptyPage(doc, Text);
        }

        if (disposed) return;
        if (!doc.root) {
          throw new Error("notes: BlockSuite-Dokument hat keine Seitenwurzel");
        }

        editorElement = new PageEditor();
        editorElement.hasViewport = true;
        editorElement.doc = doc;
        editorElement.classList.add("blocksuite-note-editor-host");
        editorElement.style.minHeight = "22rem";
        editorElement.style.height = "100%";
        editorElement.style.display = "block";

        if (!container) return;
        container.replaceChildren(editorElement);

        // Lit rendert asynchron. Ohne updateComplete setzen wir "ready",
        // obwohl page-editor noch leer ist -- genau das weisse Rechteck.
        await editorElement.updateComplete;
        if (disposed) return;

        const pageRoot = editorElement.querySelector("affine-page-root") as
          | (HTMLElement & { focusFirstParagraph?: () => void })
          | null;
        if (!pageRoot && !editorElement.querySelector("rich-text, affine-paragraph")) {
          throw new Error("notes: PageEditor hat keine sichtbaren Bloecke gerendert");
        }

        // BlockSuite 0.19.5 hat keine i18n -- Slash-Menue nach App-Sprache.
        applyBlockSuiteUiLocale(tRef.current, editorElement, locale);

        // BlockSuite fuehrt den Schreibschutz ueber den Awareness-Speicher;
        // `doc.readonly` ist nur der Lesezugriff darauf. Muss nach dem Aufbau
        // gesetzt werden, weil der Editor den Zustand beim Anhaengen liest.
        doc.awarenessStore.setReadonly(doc.blockCollection, !canWrite);

        onDocReadyRef.current(spaceDoc, { hydratedFromServer });
        setReady(true);

        // Erst JETZT auf Aenderungen hoeren: das Hydrieren und der Aufbau des
        // Mindestbaums oben haben bereits Updates erzeugt, und die sind kein
        // Grund zu speichern -- fuer einen lokal angelegten Baum allerdings
        // doch, sonst liegt auf dem Server weiter kein Seitenwurzel-Stand.
        updateHandler = (_update, origin) => {
          void origin;
          onChangeRef.current();
        };
        spaceDoc.on("update", updateHandler);

        if (!hydratedFromServer) onChangeRef.current();
      } catch (error) {
        console.error("notes: BlockSuite-Editor konnte nicht geladen werden", error);
        if (!disposed) setFailed(true);
      }
    })();

    return () => {
      disposed = true;
      if (spaceDoc && updateHandler) spaceDoc.off("update", updateHandler);
      onDocReadyRef.current(null);
      // Das Element aus dem Baum nehmen loest Lits disconnectedCallback aus,
      // das seinerseits die Editor-internen Abonnements abbaut.
      editorElement?.remove();
      container?.replaceChildren();
    };
  }, [noteId, canWrite]);

  // Sprachwechsel ohne Editor-Neubau: DEFAULT_CONFIG und die gemountete
  // Widget-Instanz bekommen nur neue Texte, der Y.Doc bleibt liegen.
  useEffect(() => {
    if (!ready) return;
    applyBlockSuiteUiLocale(t, containerRef.current, locale);
  }, [locale, ready, t]);

  if (failed) {
    return (
      <div className="flex min-h-[280px] items-center justify-center p-6">
        <p role="alert" className="text-sm text-destructive">
          {t("notes.editor.blocksuiteLoadFailed")}
        </p>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-[22rem] min-w-0 flex-1 flex-col overflow-visible">
      {!ready ? (
        <p className="p-4 text-sm text-muted-foreground">{t("notes.editor.loading")}</p>
      ) : null}
      <div ref={containerRef} className="blocksuite-note-editor h-full min-h-[22rem] flex-1" />
    </div>
  );
}
