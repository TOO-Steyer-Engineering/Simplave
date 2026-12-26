import { A4_HEIGHT_PX, A4_WIDTH_PX } from "@/lib/finance/letterhead-preview-fit";

const PAGE_GAP_PX = 16;

const SCREEN_PAGE_CSS = `
  html, body { margin: 0 !important; background: transparent !important; }
  .page {
    display: flex !important;
    flex-direction: column !important;
    width: 210mm !important;
    height: 297mm !important;
    min-height: 297mm !important;
    max-height: 297mm !important;
    margin: 0 0 ${PAGE_GAP_PX}px !important;
    overflow: hidden !important;
    box-shadow: none !important;
  }
  .page:last-child { margin-bottom: 0 !important; }
  .document-area { flex: 1 1 auto !important; min-height: 0 !important; overflow: hidden !important; }
  .letterhead-body { height: 100% !important; min-height: 0 !important; overflow: hidden !important; }
`;

export type LetterheadPreviewMetrics = {
  pages: number;
  pageWidth: number;
  pageHeight: number;
  totalHeight: number;
};

function overflows(slot: HTMLElement): boolean {
  if (slot.clientHeight < 8) return false;
  return slot.scrollHeight > slot.clientHeight + 1;
}

function isTable(node: ChildNode): node is HTMLTableElement {
  return node.nodeName === "TABLE";
}

function nextBody(template: HTMLElement, parent: HTMLElement): HTMLElement {
  const page = template.cloneNode(true) as HTMLElement;
  parent.appendChild(page);
  const body = page.querySelector(".letterhead-body");
  if (!(body instanceof HTMLElement)) return page;
  return body;
}

function splitTable(slot: HTMLElement, table: HTMLTableElement, openPage: () => HTMLElement): HTMLElement {
  const rows = [...(table.tBodies[0]?.rows ?? [])];
  if (rows.length === 0) {
    slot.appendChild(table);
    return slot;
  }
  const doc = table.ownerDocument;
  const makeTable = () => {
    const copy = table.cloneNode(false) as HTMLTableElement;
    if (table.tHead) copy.appendChild(table.tHead.cloneNode(true));
    const body = doc.createElement("tbody");
    copy.appendChild(body);
    return { copy, body };
  };
  let current = makeTable();
  slot.appendChild(current.copy);
  for (const row of rows) {
    current.body.appendChild(row);
    if (!overflows(slot)) continue;
    current.body.removeChild(row);
    if (current.body.rows.length === 0) {
      current.body.appendChild(row);
      continue;
    }
    slot = openPage();
    current = makeTable();
    slot.appendChild(current.copy);
    current.body.appendChild(row);
  }
  return slot;
}

/** Schneidet einen überlangen Brief in weitere A4-Seiten mit demselben Briefkopf. */
export function paginateLetterheadDocument(doc: Document): LetterheadPreviewMetrics {
  if (!doc.getElementById("letterhead-preview-pages")) {
    const style = doc.createElement("style");
    style.id = "letterhead-preview-pages";
    style.textContent = SCREEN_PAGE_CSS;
    doc.head?.appendChild(style);
  }

  const first = doc.querySelector(".page");
  if (!(first instanceof HTMLElement) || first.dataset.previewPaginated === "true") {
    const page = first instanceof HTMLElement ? first : null;
    const pageWidth = page?.offsetWidth || A4_WIDTH_PX;
    const pageHeight = page?.offsetHeight || A4_HEIGHT_PX;
    const pages = doc.querySelectorAll(".page").length || 1;
    const totalHeight = doc.body?.scrollHeight || pageHeight * pages;
    return { pages, pageWidth, pageHeight, totalHeight };
  }

  const body = first.querySelector(".letterhead-body");
  if (!(body instanceof HTMLElement)) {
    first.dataset.previewPaginated = "true";
    return {
      pages: 1,
      pageWidth: first.offsetWidth || A4_WIDTH_PX,
      pageHeight: first.offsetHeight || A4_HEIGHT_PX,
      totalHeight: first.offsetHeight || A4_HEIGHT_PX,
    };
  }
  if (body.clientHeight < 8) {
    return {
      pages: 1,
      pageWidth: first.offsetWidth || A4_WIDTH_PX,
      pageHeight: first.offsetHeight || A4_HEIGHT_PX,
      totalHeight: first.offsetHeight || A4_HEIGHT_PX,
    };
  }
  if (!overflows(body)) {
    first.dataset.previewPaginated = "true";
    return {
      pages: 1,
      pageWidth: first.offsetWidth || A4_WIDTH_PX,
      pageHeight: first.offsetHeight || A4_HEIGHT_PX,
      totalHeight: first.offsetHeight || A4_HEIGHT_PX,
    };
  }

  const nodes = [...body.childNodes].filter(
    (node) => node.nodeType !== Node.TEXT_NODE || Boolean(node.textContent?.trim()),
  );
  const template = first.cloneNode(true) as HTMLElement;
  template.querySelector(".letterhead-body")?.replaceChildren();
  body.replaceChildren();
  const parent = first.parentElement ?? doc.body;
  let slot = body;
  let pages = 1;

  const openPage = () => {
    slot = nextBody(template, parent);
    pages += 1;
    return slot;
  };

  for (const node of nodes) {
    slot.appendChild(node);
    if (!overflows(slot)) continue;
    slot.removeChild(node);
    if (isTable(node)) {
      slot = splitTable(slot, node, openPage);
      continue;
    }
    if (slot.childNodes.length === 0) {
      slot.appendChild(node);
      continue;
    }
    slot = openPage();
    slot.appendChild(node);
  }

  first.dataset.previewPaginated = "true";
  doc.querySelectorAll(".page").forEach((page) => {
    if (page instanceof HTMLElement) page.dataset.previewPaginated = "true";
  });

  return {
    pages,
    pageWidth: first.offsetWidth || A4_WIDTH_PX,
    pageHeight: first.offsetHeight || A4_HEIGHT_PX,
    totalHeight: doc.body?.scrollHeight || (first.offsetHeight || A4_HEIGHT_PX) * pages,
  };
}
