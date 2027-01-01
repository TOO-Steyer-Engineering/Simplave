import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import type { TimesheetPdfLine, TimesheetPdfModel } from "@/lib/self-service/timesheet-pdf-model";

/**
 * Stundenzettel („hour report“) wie er an Kunden geht: A4 quer, Kopf mit Logo, Mitarbeiter und
 * Monat, Tabelle mit KW-Zwischenzeilen und Wochensumme, Gesamtsumme, unten Datum und die beiden
 * Unterschriften (Kunde, Mitarbeiter) jeweils mit Namen in Druckbuchstaben.
 */

const PAGE_WIDTH = 841.89;
const PAGE_HEIGHT = 595.28;
const MARGIN_X = 28;
/** Kopfzeile der Tabelle und Standardhöhe einer Zeile. */
const HEAD_H = 15;
const ROW_H_MAX = 15;
/** Kleinste Zeilenhöhe, bevor die Tabelle doch auf eine zweite Seite umbricht. */
const ROW_H_MIN = 10;
const TABLE_TOP = PAGE_HEIGHT - 70;
/** Grundlinie der Unterschriftenzeilen; darüber bleibt Platz für die Unterschriftsbilder. */
const SIGNATURE_BASE_Y = 44;
const FOOTER_TOP = SIGNATURE_BASE_Y + 42;
const BOTTOM_MARGIN = 36;

const HEADER_BAND = rgb(0.651, 0.678, 0.627); // #A6ADA0
const WEEK_BAND = rgb(0.784, 0.796, 0.741); // #C8CBBD
const RULE_DARK = rgb(0.25, 0.27, 0.24);
const RULE_LIGHT = rgb(0.78, 0.78, 0.78);
const TEXT = rgb(0.1, 0.1, 0.1);
const TEXT_MUTED = rgb(0.25, 0.25, 0.25);
const BRAND = rgb(0.22, 0.3, 0.24);

type Align = "left" | "center" | "right";
const COLUMNS: { key: string; label: string; width: number; align: Align }[] = [
  { key: "project", label: "project", width: 118, align: "left" },
  { key: "date", label: "date", width: 70, align: "center" },
  { key: "start", label: "start", width: 44, align: "center" },
  { key: "end", label: "end", width: 44, align: "center" },
  { key: "pause", label: "pause", width: 44, align: "center" },
  { key: "total", label: "total h", width: 54, align: "center" },
  { key: "comment", label: "comment", width: 0, align: "left" },
];
const TABLE_WIDTH = PAGE_WIDTH - 2 * MARGIN_X;
COLUMNS[COLUMNS.length - 1].width = TABLE_WIDTH - COLUMNS.slice(0, -1).reduce((s, c) => s + c.width, 0);

const WEEKDAYS_DE = ["Son", "Mon", "Die", "Mit", "Don", "Fre", "Sam"];

export type TimesheetPdfLetterhead = {
  displayName: string;
  addressLines: string[];
  /** Firmenlogo (PNG oder JPEG); SVG wird nicht eingebettet. */
  logo?: { bytes: Uint8Array; type: "png" | "jpg" };
};

export type RenderTimesheetPdfOptions = {
  customerPng?: Uint8Array;
  employeePng?: Uint8Array;
  /** Name des Unterzeichners beim Kunden (Druckbuchstaben-Zeile). */
  customerSignerName?: string;
  letterhead?: TimesheetPdfLetterhead;
};

export function sanitizePdfWinAnsi(text: string, font: PDFFont): string {
  let out = "";
  for (const ch of text) {
    try {
      font.encodeText(ch);
      out += ch;
    } catch {
      out += "?";
    }
  }
  return out;
}

/** „PRJ-001: MMA Musterprojekt“ → „MMA Musterprojekt“ (Projektnummer steht nicht auf dem Zettel). */
export function timesheetProjectName(label: string): string {
  const match = /^[A-Z0-9][A-Z0-9._/-]*:\s+(.+)$/.exec(label.trim());
  return (match ? match[1] : label).trim();
}

/** „2026-11-02“ → „02. Mon“ */
export function timesheetDayLabel(workDate: string): string {
  const d = new Date(`${workDate}T12:00:00`);
  return `${String(d.getDate()).padStart(2, "0")}. ${WEEKDAYS_DE[d.getDay()]}`;
}

/** Pause „00:45“ → „0,75“ (Stunden dezimal). */
export function timesheetPauseHours(pauseLabel: string): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(pauseLabel.trim());
  const hours = m ? Number(m[1]) + Number(m[2]) / 60 : 0;
  return hours.toFixed(2).replace(".", ",");
}

function hoursText(value: number): string {
  return `${value.toFixed(2).replace(".", ",")} h`;
}

function lineHoursText(line: TimesheetPdfLine): string {
  const n = Number(line.hoursLabel.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? hoursText(n) : `${line.hoursLabel} h`;
}

export async function renderTimesheetPdf(
  model: TimesheetPdfModel,
  options?: RenderTimesheetPdfOptions,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(model.title);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdf.embedFont(StandardFonts.HelveticaOblique);

  let logo: PDFImage | null = null;
  const logoInput = options?.letterhead?.logo;
  if (logoInput) {
    try {
      logo = logoInput.type === "png" ? await pdf.embedPng(logoInput.bytes) : await pdf.embedJpg(logoInput.bytes);
    } catch {
      logo = null;
    }
  }

  const text = (
    page: PDFPage,
    value: string,
    x: number,
    y: number,
    size: number,
    face: PDFFont = font,
    color = TEXT,
  ) => {
    page.drawText(sanitizePdfWinAnsi(value, face), { x, y, size, font: face, color });
  };

  /** Text in einer Zelle ausrichten und auf die Breite kürzen. */
  const cell = (page: PDFPage, value: string, x: number, width: number, y: number, align: Align, size: number, face: PDFFont) => {
    let v = sanitizePdfWinAnsi(value, face);
    const max = width - 6;
    if (face.widthOfTextAtSize(v, size) > max) {
      while (v.length > 0 && face.widthOfTextAtSize(`${v}…`, size) > max) v = v.slice(0, -1);
      v = v ? `${v.trimEnd()}…` : "";
    }
    const w = face.widthOfTextAtSize(v, size);
    const tx = align === "left" ? x + 3 : align === "right" ? x + width - 3 - w : x + (width - w) / 2;
    page.drawText(v, { x: tx, y, size, font: face, color: TEXT });
  };

  const colX = (index: number) => MARGIN_X + COLUMNS.slice(0, index).reduce((s, c) => s + c.width, 0);

  const drawHeader = (page: PDFPage) => {
    const top = PAGE_HEIGHT - 30;
    if (logo) {
      const h = 34;
      const w = Math.min(170, (logo.width / logo.height) * h);
      page.drawImage(logo, { x: MARGIN_X, y: top - h + 6, width: w, height: (w / logo.width) * logo.height });
    } else if (options?.letterhead?.displayName) {
      text(page, options.letterhead.displayName, MARGIN_X, top - 14, 13, fontBold, BRAND);
    }
    text(page, "employee:", 213, top - 8, 8, font, TEXT_MUTED);
    text(page, model.employeeName, 213, top - 20, 8);
    text(page, "month and year:", 330, top - 8, 8, font, TEXT_MUTED);
    text(page, model.periodLabel, 330, top - 20, 8);
    const label = "hour report";
    text(page, label, PAGE_WIDTH - MARGIN_X - fontItalic.widthOfTextAtSize(label, 9), top - 2, 9, fontItalic);
  };

  const drawTableHead = (page: PDFPage, y: number): number => {
    page.drawRectangle({ x: MARGIN_X, y: y - HEAD_H + 4, width: TABLE_WIDTH, height: HEAD_H + 4, color: HEADER_BAND });
    COLUMNS.forEach((c, i) => cell(page, c.label, colX(i), c.width, y - 6, "center", 7, font));
    return y - HEAD_H - 4;
  };

  // Zeilenhöhe so wählen, dass Tabelle und Unterschriften möglichst auf eine Seite passen
  // (ein Monat mit rund 30 Einträgen plus KW-Zeilen und Summe).
  const rowCount = model.lines.length + new Set(model.lines.map((l) => l.isoWeek)).size + 1;
  const available = TABLE_TOP - HEAD_H - 4 - FOOTER_TOP;
  const ROW_H = Math.min(ROW_H_MAX, Math.max(ROW_H_MIN, Math.floor((available / rowCount) * 10) / 10));
  const scale = ROW_H / ROW_H_MAX;
  const PAD = 4 * scale;
  const bodySize = Math.max(6.5, 8 * scale);
  const bandSize = Math.max(6.5, 7.5 * scale);

  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  drawHeader(page);
  let y = drawTableHead(page, TABLE_TOP);

  const ensureRoom = (rows = 1) => {
    if (y - rows * ROW_H < BOTTOM_MARGIN) {
      page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      drawHeader(page);
      y = drawTableHead(page, TABLE_TOP);
    }
  };

  const band = (label: string, total: string, color: typeof WEEK_BAND, labelCol: number) => {
    page.drawRectangle({ x: MARGIN_X, y: y - PAD, width: TABLE_WIDTH, height: ROW_H, color });
    page.drawLine({
      start: { x: MARGIN_X, y: y - PAD },
      end: { x: MARGIN_X + TABLE_WIDTH, y: y - PAD },
      thickness: 0.9,
      color: RULE_DARK,
    });
    const labelWidth = COLUMNS.slice(labelCol, 5).reduce((s, c) => s + c.width, 0);
    cell(page, label, colX(labelCol), labelWidth, y, labelCol === 1 ? "left" : "right", bandSize, fontBold);
    cell(page, total, colX(5), COLUMNS[5].width, y, "center", bandSize, fontBold);
    y -= ROW_H;
  };

  const weekHours = new Map(model.weekTotals.map((w) => [w.isoWeek, w.hours]));
  let currentWeek: number | null = null;
  for (const line of model.lines) {
    if (line.isoWeek !== currentWeek) {
      ensureRoom(2);
      currentWeek = line.isoWeek;
      band(`Calendarweek ${line.isoWeek}`, hoursText(weekHours.get(line.isoWeek) ?? 0), WEEK_BAND, 1);
    }
    ensureRoom(1);
    const values = [
      timesheetProjectName(line.projectLabel),
      timesheetDayLabel(line.workDate),
      line.startLabel,
      line.endLabel,
      timesheetPauseHours(line.pauseLabel),
      lineHoursText(line),
      line.comment,
    ];
    values.forEach((v, i) => cell(page, v, colX(i), COLUMNS[i].width, y, COLUMNS[i].align, bodySize, font));
    page.drawLine({
      start: { x: MARGIN_X, y: y - PAD },
      end: { x: MARGIN_X + TABLE_WIDTH, y: y - PAD },
      thickness: 0.5,
      color: RULE_LIGHT,
    });
    y -= ROW_H;
  }
  ensureRoom(1);
  band("total hours:", hoursText(model.grandTotalHours), HEADER_BAND, 2);

  // Fuß: Datum, Unterschrift Kunde + Name, Unterschrift Mitarbeiter + Name.
  if (y + ROW_H - PAD < FOOTER_TOP) {
    page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    drawHeader(page);
  }
  const baseY = SIGNATURE_BASE_Y;
  const signatureLine = (x1: number, x2: number, caption: string, value?: string, valueFace: PDFFont = font) => {
    page.drawLine({ start: { x: x1, y: baseY }, end: { x: x2, y: baseY }, thickness: 0.8, color: RULE_DARK });
    const cw = font.widthOfTextAtSize(caption, 6);
    text(page, caption, x1 + (x2 - x1 - cw) / 2, baseY - 8, 6, font, TEXT_MUTED);
    if (value) {
      const safe = sanitizePdfWinAnsi(value, valueFace);
      const vw = valueFace.widthOfTextAtSize(safe, 8.5);
      page.drawText(safe, { x: x1 + (x2 - x1 - vw) / 2, y: baseY + 3, size: 8.5, font: valueFace, color: TEXT });
    }
  };
  const signatureImage = async (png: Uint8Array | undefined, x1: number, x2: number) => {
    if (!png) return;
    try {
      const img = await pdf.embedPng(png);
      const maxW = x2 - x1 - 6;
      const maxH = 34;
      const scale = Math.min(maxW / img.width, maxH / img.height);
      const w = img.width * scale;
      page.drawImage(img, { x: x1 + (x2 - x1 - w) / 2, y: baseY + 1, width: w, height: img.height * scale });
    } catch {
      // unlesbares Bild: Linie bleibt leer
    }
  };

  signatureLine(54, 130, "date", model.footerDate);
  text(page, "Signature:", 178, baseY + 2, 6.5, font, TEXT_MUTED);
  signatureLine(213, 325, "client");
  await signatureImage(options?.customerPng, 213, 325);
  signatureLine(348, 447, "name in block letters", options?.customerSignerName ?? "");
  text(page, "Signature:", 525, baseY + 2, 6.5, font, TEXT_MUTED);
  signatureLine(560, 672, "employee");
  await signatureImage(options?.employeePng, 560, 672);
  signatureLine(683, 800, "name in block letters", model.employeeName);

  return pdf.save();
}
