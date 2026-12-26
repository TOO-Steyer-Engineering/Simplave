/**
 * BlockSuite-Blockbaum → HTML und Suchtext, ausschliesslich mit nacktem Yjs.
 *
 * WARUM OHNE @blocksuite/*: die Ableitung laeuft im Next.js-Serverprozess.
 * `@blocksuite/blocks` zieht Lit-Web-Components nach, die ein DOM erwarten und
 * beim blossen Import offene Handles hinterlassen (im Probelauf blieb ein
 * nackter Node-Prozess danach haengen). Genau dieselbe Klasse von Problem hat
 * das Modul schon einmal mit TipTaps generateHTML + Domino gekostet (siehe
 * Kopfkommentar in note-content.server.ts). Deshalb hier: die Yjs-Struktur
 * direkt lesen. Sie ist stabil, dokumentiert sich ueber die sys:-Schluessel
 * selbst und braucht kein DOM.
 *
 * Aufbau, den BlockSuite in `spaceDoc` ablegt (gegen 0.19.5 verifiziert):
 *
 *   spaceDoc.getMap("blocks")            Y.Map<blockId, Y.Map>
 *     └─ "sys:id"        string
 *        "sys:flavour"   string          z. B. "affine:paragraph"
 *        "sys:children"  Y.Array<string> Block-Ids der Kinder
 *        "prop:text"     Y.Text          Rich-Text mit Delta-Attributen
 *        "prop:*"        beliebig        flavour-abhaengige Eigenschaften
 *
 * Dieses Modul ist isomorph (Browser + Server) und haelt sich an dieselbe
 * Regel wie note-content.ts: kein DOM, keine Node-Kernmodule.
 */
import * as Y from "yjs";

/**
 * Name der Y.Map, unter der BlockSuite den Blockbaum ablegt. Gegenstueck zu
 * NOTES_YDOC_FIELD (dem TipTap-Fragmentnamen) -- an genau diesen beiden
 * Schluesseln unterscheiden sich die beiden Inhaltsformate im Y.Doc.
 */
export const BLOCKSUITE_BLOCKS_FIELD = "blocks";

const FLAVOUR_KEY = "sys:flavour";
const CHILDREN_KEY = "sys:children";
const TEXT_KEY = "prop:text";
const TYPE_KEY = "prop:type";

type BlockMap = Y.Map<unknown>;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Nur http/https/mailto zulassen. content_html wird an anderer Stelle
 * angezeigt; ein `javascript:`-Ziel aus einem manipulierten Dokument waere
 * sonst ein gespeicherter XSS-Vektor -- dieselbe Sorgfalt, die
 * resolveNoteAttachmentDelivery fuer Anhaenge aufbringt.
 */
function safeHref(raw: string): string | null {
  const value = raw.trim();
  if (!/^(https?:|mailto:)/i.test(value)) return null;
  return value;
}

type Delta = { insert?: unknown; attributes?: Record<string, unknown> };

function deltaOf(block: BlockMap): Delta[] {
  const text = block.get(TEXT_KEY);
  if (!(text instanceof Y.Text)) return [];
  return text.toDelta() as Delta[];
}

function plainTextOf(block: BlockMap): string {
  const text = block.get(TEXT_KEY);
  return text instanceof Y.Text ? text.toString() : "";
}

/**
 * Delta-Attribute nach HTML. Reihenfolge ist bewusst fest (Link aussen, Code
 * innen) -- so entsteht fuer denselben Inhalt immer dasselbe Markup, was die
 * Ableitung vergleichbar und testbar macht.
 */
function renderInline(deltas: Delta[]): string {
  return deltas
    .map((delta) => {
      if (typeof delta.insert !== "string") return "";
      let html = escapeHtml(delta.insert);
      const attrs = delta.attributes ?? {};

      if (attrs.code) html = `<code>${html}</code>`;
      if (attrs.bold) html = `<strong>${html}</strong>`;
      if (attrs.italic) html = `<em>${html}</em>`;
      if (attrs.underline) html = `<u>${html}</u>`;
      if (attrs.strike) html = `<s>${html}</s>`;
      if (typeof attrs.link === "string") {
        const href = safeHref(attrs.link);
        if (href) {
          html = `<a href="${escapeHtml(href)}" rel="noopener noreferrer">${html}</a>`;
        }
      }
      return html;
    })
    .join("");
}

function childIdsOf(block: BlockMap): string[] {
  const children = block.get(CHILDREN_KEY);
  if (children instanceof Y.Array) return children.toArray() as string[];
  return [];
}

function flavourOf(block: BlockMap): string {
  const flavour = block.get(FLAVOUR_KEY);
  return typeof flavour === "string" ? flavour : "";
}

/** Welcher Listen-Container ein affine:list-Block braucht (fuer die Gruppierung). */
function listContainerOf(block: BlockMap): "ul" | "ol" | "task" | null {
  if (flavourOf(block) !== "affine:list") return null;
  const type = block.get(TYPE_KEY);
  if (type === "numbered") return "ol";
  if (type === "todo") return "task";
  return "ul";
}

type Ctx = { blocks: Y.Map<unknown>; seen: Set<string> };

function blockById(blocks: Y.Map<unknown>, id: string): BlockMap | null {
  const block = blocks.get(id);
  return block instanceof Y.Map ? (block as BlockMap) : null;
}

/**
 * Rendert eine Geschwisterfolge. Aufeinanderfolgende Listenpunkte gleicher Art
 * werden zu EINEM <ul>/<ol> zusammengefasst -- BlockSuite legt jeden Punkt als
 * eigenen Geschwisterblock ab, ein naives Rendern ergaebe pro Punkt eine
 * eigene Liste.
 */
function renderSiblings(ctx: Ctx, ids: string[]): string {
  let html = "";
  let index = 0;

  while (index < ids.length) {
    const block = blockById(ctx.blocks, ids[index]);
    if (!block) {
      index += 1;
      continue;
    }

    const container = listContainerOf(block);
    if (!container) {
      html += renderBlock(ctx, ids[index]);
      index += 1;
      continue;
    }

    const items: string[] = [];
    while (index < ids.length) {
      const candidate = blockById(ctx.blocks, ids[index]);
      if (!candidate || listContainerOf(candidate) !== container) break;
      items.push(renderListItem(ctx, ids[index], candidate));
      index += 1;
    }

    if (container === "ol") html += `<ol>${items.join("")}</ol>`;
    else if (container === "task") html += `<ul data-type="taskList">${items.join("")}</ul>`;
    else html += `<ul>${items.join("")}</ul>`;
  }

  return html;
}

function renderListItem(ctx: Ctx, id: string, block: BlockMap): string {
  if (ctx.seen.has(id)) return "";
  ctx.seen.add(id);

  const inner = renderInline(deltaOf(block));
  const nested = renderSiblings(ctx, childIdsOf(block));

  if (listContainerOf(block) === "task") {
    const checked = block.get("prop:checked") === true;
    return `<li data-type="taskItem" data-checked="${checked}">${inner}${nested}</li>`;
  }
  return `<li>${inner}${nested}</li>`;
}

function renderBlock(ctx: Ctx, id: string): string {
  const block = blockById(ctx.blocks, id);
  if (!block) return "";

  // Zyklenschutz: sys:children ist eine freie Id-Liste ohne
  // Datenbank-Constraint. Ein (durch Fehler oder Manipulation) zyklischer
  // Baum wuerde die Ableitung sonst in eine Endlosrekursion schicken und den
  // Serverprozess mitnehmen.
  if (ctx.seen.has(id)) return "";
  ctx.seen.add(id);

  const flavour = flavourOf(block);
  const children = childIdsOf(block);

  switch (flavour) {
    case "affine:page":
      return renderSiblings(ctx, children);

    // Reine Canvas-Daten des Edgeless-Modus -- im Dokument nicht sichtbar.
    case "affine:surface":
      return "";

    case "affine:note": {
      // displayMode "edgeless" heisst: dieser Block erscheint nur auf der
      // Whiteboard-Flaeche, nicht im Dokument.
      if (block.get("prop:displayMode") === "edgeless") return "";
      return renderSiblings(ctx, children);
    }

    case "affine:paragraph": {
      const type = block.get(TYPE_KEY);
      const inner = renderInline(deltaOf(block));
      const nested = renderSiblings(ctx, children);
      if (typeof type === "string" && /^h[1-6]$/.test(type)) {
        return `<${type}>${inner}</${type}>${nested}`;
      }
      if (type === "quote") return `<blockquote>${inner}${nested}</blockquote>`;
      return `<p>${inner}</p>${nested}`;
    }

    case "affine:code": {
      const language = block.get("prop:language");
      const cls = typeof language === "string" && language.length > 0
        ? ` class="language-${escapeHtml(language)}"`
        : "";
      return `<pre><code${cls}>${escapeHtml(plainTextOf(block))}</code></pre>`;
    }

    case "affine:divider":
      return "<hr>";

    case "affine:image": {
      const caption = block.get("prop:caption");
      const alt = typeof caption === "string" ? escapeHtml(caption) : "";
      const sourceId = block.get("prop:sourceId");
      // Der Bildinhalt liegt nicht im Y.Doc, sondern im Blob-Speicher der
      // Notiz (siehe blocksuite-blobs.ts). Die Ableitung kennt hier weder
      // Mandant noch Notiz-Id und kann deshalb keine absolute URL bauen --
      // sie hinterlaesst die Blob-Referenz, damit die Anzeige sie aufloesen
      // kann, statt ein totes <img> zu erzeugen.
      const ref = typeof sourceId === "string" ? escapeHtml(sourceId) : "";
      return `<figure data-blocksuite-blob="${ref}"><img alt="${alt}" data-blob="${ref}"></figure>`;
    }

    case "affine:attachment": {
      const name = block.get("prop:name");
      return `<p data-blocksuite-attachment>${escapeHtml(typeof name === "string" ? name : "")}</p>`;
    }

    case "affine:bookmark":
    case "affine:embed-linked-doc":
    case "affine:embed-synced-doc": {
      const url = block.get("prop:url");
      const href = typeof url === "string" ? safeHref(url) : null;
      if (!href) return "";
      const label = escapeHtml(href);
      return `<p><a href="${escapeHtml(href)}" rel="noopener noreferrer">${label}</a></p>`;
    }

    default: {
      // Unbekannte oder kuenftige Flavours: Inhalt nicht verschlucken.
      const inner = renderInline(deltaOf(block));
      const nested = renderSiblings(ctx, children);
      if (!inner && !nested) return "";
      return `${inner ? `<p>${inner}</p>` : ""}${nested}`;
    }
  }
}

function rootIdOf(blocks: Y.Map<unknown>): string | null {
  let fallback: string | null = null;
  for (const [id, block] of blocks.entries()) {
    if (!(block instanceof Y.Map)) continue;
    if (flavourOf(block as BlockMap) === "affine:page") return id;
    fallback ??= id;
  }
  return fallback;
}

function docFromState(state: Uint8Array): Y.Doc {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  return doc;
}

/**
 * Erkennt am belegten Top-Level-Schluessel, ob ein ydoc_state ein
 * BlockSuite-Dokument ist. Nur fuer Diagnose/Absicherung gedacht -- die
 * verbindliche Auskunft gibt die Spalte notes.notes.editor_kind.
 */
export function looksLikeBlockSuiteState(state: Uint8Array | null): boolean {
  if (!state || state.byteLength === 0) return false;
  const doc = docFromState(state);
  return doc.share.has(BLOCKSUITE_BLOCKS_FIELD);
}

/**
 * Ob der Stand eine `affine:page`-Wurzel hat -- das ist die Bedingung, unter
 * der der Page-Editor `doc.root` setzen kann. Ein nichtleeres Yjs-Update
 * reicht nicht: `Y.encodeStateAsUpdate(new Y.Doc())` hat Bytes, aber keinen
 * Blockbaum. Genau so landet ein reines Delta ohne Basisbaum auf dem Server
 * (Client hatte den Baum lokal gebaut und nur die Differenz geschickt).
 */
export function blockSuiteStateHasPageRoot(state: Uint8Array | null): boolean {
  if (!state || state.byteLength === 0) return false;
  const doc = docFromState(state);
  const blocks = doc.getMap(BLOCKSUITE_BLOCKS_FIELD);
  for (const block of blocks.values()) {
    if (block instanceof Y.Map && flavourOf(block as BlockMap) === "affine:page") {
      return true;
    }
  }
  return false;
}

export function deriveBlockSuiteHtml(state: Uint8Array | null): string {
  if (!state || state.byteLength === 0) return "";
  const doc = docFromState(state);
  const blocks = doc.getMap(BLOCKSUITE_BLOCKS_FIELD);
  if (blocks.size === 0) return "";

  const root = rootIdOf(blocks);
  if (!root) return "";
  return renderBlock({ blocks, seen: new Set() }, root);
}

/**
 * Reiner Suchtext (speist content_text und damit search_vector). Block fuer
 * Block, eine Zeile je Block -- dieselbe Zeilenlogik wie zuvor bei TipTap
 * (blockSeparator "\n"), damit deriveNoteTitle unveraendert weiterarbeitet.
 */
export function deriveBlockSuiteText(state: Uint8Array | null): string {
  if (!state || state.byteLength === 0) return "";
  const doc = docFromState(state);
  const blocks = doc.getMap(BLOCKSUITE_BLOCKS_FIELD);
  if (blocks.size === 0) return "";

  const root = rootIdOf(blocks);
  if (!root) return "";

  const lines: string[] = [];
  const seen = new Set<string>();

  const walk = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const block = blockById(blocks, id);
    if (!block) return;

    const flavour = flavourOf(block);
    if (flavour === "affine:surface") return;
    if (flavour === "affine:note" && block.get("prop:displayMode") === "edgeless") return;

    const text = plainTextOf(block);
    if (text.length > 0) lines.push(text);

    for (const childId of childIdsOf(block)) walk(childId);
  };

  walk(root);
  return lines.join("\n");
}

/**
 * Flavour-Versionen aus @blocksuite/affine-model 0.19.5. Der Page-Editor
 * vergleicht sys:version mit genau diesen Zahlen und bricht sonst mit
 * "Version mismatch for block page, expected 2, actual 1" ab -- das ist
 * kein Warnhinweis, sondern ein harter Render-Fehler.
 */
export const BLOCKSUITE_FLAVOUR_VERSIONS: Record<string, number> = {
  "affine:page": 2,
  "affine:surface": 5,
  "affine:note": 1,
  "affine:paragraph": 1,
  "affine:list": 1,
  "affine:code": 1,
  "affine:divider": 1,
};

/** Boxed-Huelle, in der BlockSuite `prop:elements` der Surface ablegt. */
const BLOCKSUITE_NATIVE_TYPE = "$blocksuite:internal:native$";

function flavourVersionOf(flavour: string): number {
  return BLOCKSUITE_FLAVOUR_VERSIONS[flavour] ?? 1;
}

function boxedEmptyMap(): Y.Map<unknown> {
  const box = new Y.Map();
  box.set("type", BLOCKSUITE_NATIVE_TYPE);
  box.set("value", new Y.Map());
  return box;
}

function putBlock(
  blocks: Y.Map<unknown>,
  id: string,
  flavour: string,
  children: string[],
  props: Record<string, unknown> = {},
): void {
  const block = new Y.Map();
  blocks.set(id, block);
  block.set("sys:id", id);
  block.set("sys:flavour", flavour);
  block.set("sys:version", flavourVersionOf(flavour));
  const childArray = new Y.Array<string>();
  childArray.push(children);
  block.set(CHILDREN_KEY, childArray);
  for (const [key, value] of Object.entries(props)) {
    block.set(`prop:${key}`, value);
  }
}

/**
 * Hebt sys:version in einem bereits hydrierten Y.Doc auf die vom Editor
 * erwarteten Werte. Noetig fuer Notizen, die vor dem Versions-Fix aus
 * Klartext erzeugt wurden (page=1 statt 2). Aendert nur abweichende
 * Versionen, die Historie bleibt dieselbe.
 */
export function upgradeBlockSuiteFlavourVersionsInDoc(doc: Y.Doc): boolean {
  const blocks = doc.getMap(BLOCKSUITE_BLOCKS_FIELD);
  if (blocks.size === 0) return false;

  let changed = false;
  doc.transact(() => {
    for (const block of blocks.values()) {
      if (!(block instanceof Y.Map)) continue;
      const flavour = block.get(FLAVOUR_KEY);
      if (typeof flavour !== "string") continue;
      const expected = BLOCKSUITE_FLAVOUR_VERSIONS[flavour];
      if (expected == null) continue;
      if (block.get("sys:version") !== expected) {
        block.set("sys:version", expected);
        changed = true;
      }
      if (flavour === "affine:page" && !(block.get("prop:title") instanceof Y.Text)) {
        block.set("prop:title", new Y.Text());
        changed = true;
      }
    }
  });
  return changed;
}

/**
 * Baut den Mindest-Blockbaum einer leeren bzw. aus Klartext gefuellten
 * BlockSuite-Notiz. Dieselbe Form, die createEmptyDoc().init() anlegt --
 * hier ohne @blocksuite/*, damit der Server eine TipTap-Notiz in ein
 * bearbeitbares BlockSuite-Dokument umschreiben kann.
 */
export function blockSuiteStateFromPlainText(text: string): Uint8Array {
  const lines = text
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line, index, all) => line.length > 0 || all.length === 1);

  const paragraphIds = (lines.length > 0 ? lines : [""]).map((_, index) => `p${index}`);

  const doc = new Y.Doc();
  const blocks = doc.getMap(BLOCKSUITE_BLOCKS_FIELD);
  doc.transact(() => {
    putBlock(blocks, "page", "affine:page", ["surface", "note"], {
      title: new Y.Text(),
    });
    putBlock(blocks, "surface", "affine:surface", [], {
      elements: boxedEmptyMap(),
    });
    putBlock(blocks, "note", "affine:note", paragraphIds, {
      xywh: "[0,0,498,92]",
      background: "--affine-note-background-white",
      index: "a0",
      lockedBySelf: false,
      hidden: false,
      displayMode: "both",
    });
    (lines.length > 0 ? lines : [""]).forEach((line, index) => {
      const textNode = new Y.Text();
      if (line.length > 0) textNode.insert(0, line);
      putBlock(blocks, `p${index}`, "affine:paragraph", [], {
        type: "text",
        text: textNode,
      });
    });
  });
  return Y.encodeStateAsUpdate(doc);
}
