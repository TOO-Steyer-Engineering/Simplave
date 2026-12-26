/**
 * Office-Serialisierung: HTML/Tabellen/Folien ↔ native Dateibytes.
 */

import {
  DEFAULT_PAGE_SETUP,
  inferPageSetupFromTwips,
  pageMarginTwips,
  pageSizeTwips,
  type OfficePageSetup,
} from "@/lib/office/page-setup";
import { toExcelFormula } from "@/lib/office/sheet-formulas";

export type { OfficePageSetup };

export type OfficeParagraph = {
  text: string;
  style: "p" | "h1" | "h2";
};

export type OfficeSheetData = {
  name: string;
  rows: string[][];
};

export type OfficeSlideLayout = "title" | "titleBody" | "twoColumn" | "blank";
export type OfficeTextAlign = "left" | "center" | "right";

export type OfficeSlideData = {
  title: string;
  body: string;
  body2?: string;
  notes?: string;
  layout?: OfficeSlideLayout;
  background?: string;
  titleAlign?: OfficeTextAlign;
  bodyAlign?: OfficeTextAlign;
  titleSize?: number;
  bodySize?: number;
  titleBold?: boolean;
  titleItalic?: boolean;
  bodyBold?: boolean;
  bodyItalic?: boolean;
  titleColor?: string;
  bodyColor?: string;
};

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function stripTags(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
}

export function htmlToParagraphs(html: string): OfficeParagraph[] {
  const matches = [...html.matchAll(/<(p|h1|h2|li)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)];
  if (matches.length === 0) {
    const text = stripTags(html).trim();
    return [{ text, style: "p" }];
  }
  return matches.map((match) => {
    const tag = (match[1] ?? "p").toLowerCase();
    return {
      text: stripTags(match[2] ?? ""),
      style: tag === "h1" ? "h1" : tag === "h2" ? "h2" : "p",
    };
  });
}

export function paragraphsToHtml(paragraphs: OfficeParagraph[]): string {
  if (paragraphs.length === 0) return "<p></p>";
  return paragraphs
    .map((p) => {
      const tag = p.style === "h1" ? "h1" : p.style === "h2" ? "h2" : "p";
      return `<${tag}>${xmlEscape(p.text).replace(/\n/g, "<br>")}</${tag}>`;
    })
    .join("");
}

function wordRun(text: string, style: OfficeParagraph["style"]): string {
  const size = style === "h1" ? "36" : style === "h2" ? "28" : "22";
  const bold = style === "h1" || style === "h2" ? "<w:b/>" : "";
  return `<w:r><w:rPr>${bold}<w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r>`;
}

export async function createWordFromParagraphs(
  paragraphs: OfficeParagraph[],
  page: OfficePageSetup = DEFAULT_PAGE_SETUP,
): Promise<ArrayBuffer> {
  const size = pageSizeTwips(page);
  const margin = pageMarginTwips(page);
  const orient = size.orient ? ` w:orient="landscape"` : "";
  const body = (paragraphs.length > 0 ? paragraphs : [{ text: "", style: "p" as const }])
    .map((p) => `<w:p>${wordRun(p.text, p.style)}</w:p>`)
    .join("");
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );
  zip.file("word/_rels/document.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`);
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${body}
    <w:sectPr>
      <w:pgSz w:w="${size.w}" w:h="${size.h}"${orient}/>
      <w:pgMar w:top="${margin}" w:right="${margin}" w:bottom="${margin}" w:left="${margin}"/>
    </w:sectPr>
  </w:body>
</w:document>`,
  );
  return zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
}

export async function extractDocxParagraphs(bytes: ArrayBuffer): Promise<OfficeParagraph[]> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file("word/document.xml")?.async("string");
  if (!xml) return [{ text: "", style: "p" }];
  const blocks = [...xml.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)];
  const paragraphs = blocks.map((block) => {
    const texts = [...block[0].matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) =>
      (m[1] ?? "")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">"),
    );
    return { text: texts.join(""), style: "p" as const };
  });
  return paragraphs.length > 0 ? paragraphs : [{ text: "", style: "p" }];
}

export async function extractDocxPageSetup(bytes: ArrayBuffer): Promise<OfficePageSetup> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file("word/document.xml")?.async("string");
  if (!xml) return DEFAULT_PAGE_SETUP;
  const match = xml.match(/<w:pgSz\b([^>]*)\/?>/);
  if (!match) return DEFAULT_PAGE_SETUP;
  const attrs = match[1] ?? "";
  const w = Number(/w:w="(\d+)"/.exec(attrs)?.[1] ?? 0);
  const h = Number(/w:h="(\d+)"/.exec(attrs)?.[1] ?? 0);
  if (!w || !h) return DEFAULT_PAGE_SETUP;
  return inferPageSetupFromTwips(w, h);
}

export async function extractSheetData(
  bytes: ArrayBuffer,
  kind: "xlsx" | "xls" | "csv" = "xlsx",
): Promise<OfficeSheetData[]> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(bytes, { type: "array", cellFormula: true });
  const names = kind === "csv" ? wb.SheetNames.slice(0, 1) : wb.SheetNames;
  return names.map((name) => ({
    name,
    rows: worksheetToRows(XLSX, wb.Sheets[name]),
  }));
}

export async function createSheetFromRows(sheets: OfficeSheetData[]): Promise<ArrayBuffer> {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const list = sheets.length > 0 ? sheets : [{ name: "Tabelle1", rows: [[""]] }];
  for (const sheet of list) {
    const ws = rowsToWorksheet(XLSX, sheet.rows.length > 0 ? sheet.rows : [[""]]);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31) || "Tabelle");
  }
  return XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
}

function worksheetToRows(
  XLSX: typeof import("xlsx"),
  sheet?: import("xlsx").WorkSheet,
): string[][] {
  if (!sheet?.["!ref"]) return [[""]];
  const range = XLSX.utils.decode_range(sheet["!ref"]);
  const rows: string[][] = [];
  for (let r = range.s.r; r <= range.e.r; r += 1) {
    const row: string[] = [];
    for (let c = range.s.c; c <= range.e.c; c += 1) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c })] as { f?: string; v?: unknown } | undefined;
      if (cell?.f) row.push(`=${cell.f}`);
      else if (cell?.v == null || cell.v === "") row.push("");
      else row.push(String(cell.v));
    }
    rows.push(row);
  }
  return rows.length > 0 ? rows : [[""]];
}

function rowsToWorksheet(XLSX: typeof import("xlsx"), rows: string[][]): import("xlsx").WorkSheet {
  const ws: import("xlsx").WorkSheet = {};
  let maxC = 0;
  let maxR = 0;
  for (let r = 0; r < rows.length; r += 1) {
    for (let c = 0; c < (rows[r]?.length ?? 0); c += 1) {
      const raw = rows[r]?.[c] ?? "";
      if (raw === "") continue;
      maxC = Math.max(maxC, c);
      maxR = Math.max(maxR, r);
      const addr = XLSX.utils.encode_cell({ r, c });
      if (raw.trimStart().startsWith("=")) {
        ws[addr] = { t: "n", f: toExcelFormula(raw), v: 0 };
      } else {
        const normalized = raw.trim().replace(",", ".");
        const asNum = Number(normalized);
        if (normalized !== "" && Number.isFinite(asNum) && /^-?\d/.test(raw.trim())) {
          ws[addr] = { t: "n", v: asNum };
        } else {
          ws[addr] = { t: "s", v: raw };
        }
      }
    }
  }
  ws["!ref"] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: Math.max(maxR, 0), c: Math.max(maxC, 0) },
  });
  return ws;
}

export async function createCsvFromRows(rows: string[][]): Promise<ArrayBuffer> {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows.length > 0 ? rows : [[""]]), "Tabelle1");
  return XLSX.write(wb, { bookType: "csv", type: "array" }) as ArrayBuffer;
}

export async function extractPptxSlides(bytes: ArrayBuffer): Promise<OfficeSlideData[]> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(bytes);
  const names = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const ai = Number(a.match(/slide(\d+)\.xml$/i)?.[1] ?? 0);
      const bi = Number(b.match(/slide(\d+)\.xml$/i)?.[1] ?? 0);
      return ai - bi;
    });
  const slides: OfficeSlideData[] = [];
  for (const name of names) {
    const xml = await zip.files[name].async("string");
    slides.push(slideFromPptxXml(xml));
  }
  return slides.length > 0 ? slides : [{ title: "", body: "", layout: "titleBody" }];
}

function decodeXmlText(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
}

function slideFromPptxXml(xml: string): OfficeSlideData {
  const shapes = [...xml.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map((block) => {
    const raw = block[0];
    const name = /<p:cNvPr[^>]* name="([^"]*)"/.exec(raw)?.[1] ?? "";
    const texts = [...raw.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)].map((m) => decodeXmlText(m[1] ?? ""));
    return { name, text: texts.join("\n") };
  });
  const byName = (name: string) => shapes.find((s) => s.name === name)?.text;
  const named = shapes.some((s) => s.name === "Title" || s.name === "Body");
  const texts = shapes.map((s) => s.text);
  const title = byName("Title") ?? (named ? "" : (texts[0] ?? ""));
  const body = byName("Body") ?? (named ? "" : texts.slice(1).join("\n"));
  const body2 = byName("Body2");
  const notes = byName("Notes");
  const bg = /<p:bg[\s\S]*?<a:srgbClr val="([0-9A-Fa-f]{6})"/.exec(xml)?.[1];
  let layout: OfficeSlideLayout = "titleBody";
  if (body2) layout = "twoColumn";
  else if (!body && !title) layout = "blank";
  else if (!body) layout = "title";
  return {
    title,
    body,
    body2,
    notes,
    layout,
    background: bg ? `#${bg}` : undefined,
  };
}

function pptxTextShape(
  id: number,
  name: string,
  text: string,
  opts?: { bold?: boolean; italic?: boolean; size?: number; color?: string; align?: OfficeTextAlign },
): string {
  const sz = (opts?.size ?? (name === "Title" ? 32 : 18)) * 100;
  // Titel sind fett, solange der Aufrufer nichts anderes sagt.
  const bold = (opts?.bold ?? name === "Title") ? "<a:b/>" : "";
  const italic = opts?.italic ? "<a:i/>" : "";
  const color = opts?.color
    ? `<a:solidFill><a:srgbClr val="${opts.color.replace("#", "")}"/></a:solidFill>`
    : "";
  const algn = opts?.align === "center" ? "ctr" : opts?.align === "right" ? "r" : "l";
  return `<p:sp>
      <p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
      <p:spPr/>
      <p:txBody><a:bodyPr/><a:lstStyle/><a:p>
        <a:pPr algn="${algn}"/>
        <a:r><a:rPr sz="${sz}">${bold}${italic}${color}</a:rPr><a:t>${xmlEscape(text)}</a:t></a:r>
      </a:p></p:txBody>
    </p:sp>`;
}

export async function createPptxFromSlides(slides: OfficeSlideData[]): Promise<ArrayBuffer> {
  const items = slides.length > 0 ? slides : [{ title: "", body: "" }];
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const overrides = items
    .map(
      (_, i) =>
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
    )
    .join("");
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${overrides}
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
</Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`,
  );
  const slideRels = items
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`,
    )
    .join("");
  zip.file(
    "ppt/_rels/presentation.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${slideRels}
</Relationships>`,
  );
  const sldIds = items
    .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`)
    .join("");
  zip.file(
    "ppt/presentation.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:sldMasterIdLst><p:sldMasterId r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIds}</p:sldIdLst>
  <p:sldSz cx="9144000" cy="5143500"/>
</p:presentation>`,
  );
  items.forEach((slide, i) => {
    zip.file(
      `ppt/slides/_rels/slide${i + 1}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`,
    );
    const bg = slide.background
      ? `<p:bg><p:bgPr><a:solidFill><a:srgbClr val="${slide.background.replace("#", "")}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>`
      : "";
    const layout = slide.layout ?? "titleBody";
    const shapes = [
      layout === "blank"
        ? ""
        : pptxTextShape(2, "Title", slide.title, {
            bold: slide.titleBold,
            italic: slide.titleItalic,
            size: slide.titleSize,
            color: slide.titleColor,
            align: slide.titleAlign,
          }),
      layout === "blank" || layout === "title"
        ? ""
        : pptxTextShape(3, "Body", slide.body, {
            bold: slide.bodyBold,
            italic: slide.bodyItalic,
            size: slide.bodySize,
            color: slide.bodyColor,
            align: slide.bodyAlign,
          }),
      layout === "twoColumn"
        ? pptxTextShape(4, "Body2", slide.body2 ?? "", {
            bold: slide.bodyBold,
            italic: slide.bodyItalic,
            size: slide.bodySize,
            color: slide.bodyColor,
            align: slide.bodyAlign,
          })
        : "",
      slide.notes ? pptxTextShape(5, "Notes", slide.notes, { size: 12 }) : "",
    ].join("");
    zip.file(
      `ppt/slides/slide${i + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:cSld>${bg}<p:spTree>
    <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
    <p:grpSpPr/>
    ${shapes}
  </p:spTree></p:cSld>
</p:sld>`,
    );
  });
  zip.file(
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`,
  );
  zip.file(
    "ppt/slideLayouts/slideLayout1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld></p:sldLayout>`,
  );
  zip.file(
    "ppt/slideMasters/_rels/slideMaster1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`,
  );
  zip.file(
    "ppt/slideMasters/slideMaster1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/></p:sldLayoutIdLst></p:sldMaster>`,
  );
  return zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
}

export function ensureOfficeFileName(name: string, extension: string): string {
  const trimmed = name.trim() || "Dokument";
  const ext = extension.replace(/^\./, "").toLowerCase();
  if (trimmed.toLowerCase().endsWith(`.${ext}`)) return trimmed;
  const stem = trimmed.replace(/\.(docx?|xlsx?|pptx?|csv|pdf|md|txt|png|jpe?g|gif|webp)$/i, "");
  return `${stem || trimmed}.${ext}`;
}

export function extensionForOfficeKind(kind: string): string {
  if (kind === "xlsx" || kind === "xls" || kind === "csv") return kind === "csv" ? "csv" : "xlsx";
  if (kind === "pptx" || kind === "ppt") return "pptx";
  if (kind === "pdf") return "pdf";
  if (kind === "markdown") return "md";
  if (kind === "text") return "txt";
  if (kind === "image") return "png";
  return "docx";
}
