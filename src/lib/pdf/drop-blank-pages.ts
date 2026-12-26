import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream, type PDFPage } from "pdf-lib";

/** Zeichnet die Seite Text, Bilder oder Linien? Reine Hintergrundflächen zählen nicht. */
function pageHasContent(page: PDFPage): boolean {
  const node = page.node;
  const contents = node.Contents();
  if (!contents) return false;
  const streams = contents instanceof PDFArray ? contents.asArray().map((ref) => node.context.lookup(ref)) : [contents];
  let ops = "";
  for (const stream of streams) {
    if (stream instanceof PDFRawStream) ops += Buffer.from(decodePDFRawStream(stream).decode()).toString("latin1");
    else if (stream && "getContents" in stream) ops += Buffer.from((stream as { getContents(): Uint8Array }).getContents()).toString("latin1");
  }
  // Kopf-/Fußzeilen und Seitenhintergrund stehen in /Artifact-Blöcken und zählen nicht als Inhalt.
  const content = ops.replace(/\/Artifact\s+(?:BMC|<<[\s\S]*?>>\s*BDC)[\s\S]*?\bEMC\b/g, "");
  return /\bBT\b|\bDo\b|\s[Ss]\s|\bsh\b/.test(content);
}

/**
 * Entfernt leere Seiten am Ende, z. B. wenn ein Briefpapier mit fester Seitenhöhe um
 * Bruchteile eines Pixels über die Druckfläche ragt. Die erste Seite bleibt immer.
 */
export async function dropTrailingBlankPages(bytes: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  let count = doc.getPageCount();
  let removed = false;
  while (count > 1 && !pageHasContent(doc.getPage(count - 1))) {
    doc.removePage(count - 1);
    count--;
    removed = true;
  }
  return removed ? doc.save() : bytes;
}
