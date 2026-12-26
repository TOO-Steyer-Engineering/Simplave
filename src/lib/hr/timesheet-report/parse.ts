/**
 * Stundenbericht (Papier/PDF) einlesen: Modellantwort bzw. Rohtext in Tageszeilen umwandeln.
 * Reine Funktionen, ohne Server-Importe, damit sie testbar bleiben.
 */

export type TimesheetReportRow = {
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM oder null */
  start: string | null;
  end: string | null;
  breakMinutes: number;
  hours: number;
  note: string | null;
};

export type ExtractedTimesheetReport = {
  personName: string | null;
  rows: TimesheetReportRow[];
};

const round2 = (n: number) => Math.round(n * 100) / 100;

function normTime(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const m = String(value).trim().match(/^(\d{1,2})[:.h](\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 24 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function normDate(value: unknown, fallbackYear: number): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return v;
  const de = v.match(/^(\d{1,2})\.(\d{1,2})\.?(\d{2,4})?$/);
  if (!de) return null;
  const day = Number(de[1]);
  const month = Number(de[2]);
  let year = de[3] ? Number(de[3]) : fallbackYear;
  if (year < 100) year += 2000;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const n = Number(value.replace(",", ".").replace(/[^\d.]/g, ""));
    return Number.isFinite(n) && value.trim() !== "" ? n : null;
  }
  return null;
}

function minutesBetween(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number) as [number, number];
  const [eh, em] = end.split(":").map(Number) as [number, number];
  let diff = eh * 60 + em - (sh * 60 + sm);
  if (diff < 0) diff += 24 * 60; // über Mitternacht
  return diff;
}

/** Eine Zeile vervollständigen: Stunden aus Von/Bis minus Pause, wenn sie fehlen. */
export function completeRow(row: TimesheetReportRow): TimesheetReportRow {
  const breakMinutes = Math.max(0, Math.round(row.breakMinutes || 0));
  let hours = row.hours;
  if ((!hours || hours <= 0) && row.start && row.end) {
    hours = Math.max(0, minutesBetween(row.start, row.end) - breakMinutes) / 60;
  }
  return { ...row, breakMinutes, hours: round2(Math.min(Math.max(hours || 0, 0), 24)) };
}

export function normalizeTimesheetReport(raw: unknown, fallbackYear = new Date().getFullYear()): ExtractedTimesheetReport {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const personName = typeof obj.personName === "string" && obj.personName.trim() ? obj.personName.trim() : null;
  const rawRows = Array.isArray(obj.rows) ? obj.rows : [];
  const rows: TimesheetReportRow[] = [];
  for (const item of rawRows) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const date = normDate(r.date, fallbackYear);
    if (!date) continue;
    const row = completeRow({
      date,
      start: normTime(r.start),
      end: normTime(r.end),
      breakMinutes: toNumber(r.breakMinutes) ?? 0,
      hours: toNumber(r.hours) ?? 0,
      note: typeof r.note === "string" && r.note.trim() ? r.note.trim().slice(0, 300) : null,
    });
    if (row.hours > 0) rows.push(row);
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  return { personName, rows };
}

export function parseTimesheetModelOutput(output: string, fallbackYear?: number): ExtractedTimesheetReport {
  const start = output.indexOf("{");
  const end = output.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("model_output_invalid");
  return normalizeTimesheetReport(JSON.parse(output.slice(start, end + 1)), fallbackYear);
}

/**
 * Ohne KI: Zeilen mit Datum und Von–Bis (z. B. „14.12.2026  07:00 - 16:30  30  9,0“) per Textsuche.
 */
export function heuristicTimesheetRows(text: string, fallbackYear = new Date().getFullYear()): ExtractedTimesheetReport {
  const rows: TimesheetReportRow[] = [];
  for (const line of text.split(/\r?\n/)) {
    const dateMatch = line.match(/\b(\d{1,2}\.\d{1,2}\.(?:\d{2,4})?)/);
    if (!dateMatch) continue;
    const date = normDate(dateMatch[1]!.replace(/\.$/, ""), fallbackYear) ?? normDate(dateMatch[1]!, fallbackYear);
    if (!date) continue;
    const rest = line.slice((dateMatch.index ?? 0) + dateMatch[0].length);
    const timeMatches = [...rest.matchAll(/\b(\d{1,2}[:.]\d{2})\b/g)];
    const times = timeMatches.map((m) => normTime(m[1]!)).filter((v): v is string => Boolean(v));
    if (times.length < 2) continue;
    // Nach „Von–Bis“: erste Zahl = Pause in Minuten, wenn danach noch die Stunden folgen.
    const second = timeMatches[1]!;
    const afterTimes = rest.slice((second.index ?? 0) + second[0].length);
    const numbers = [...afterTimes.matchAll(/\b(\d{1,3}(?:[,.]\d{1,2})?)\b/g)].map((m) => Number(m[1]!.replace(",", ".")));
    const breakMinutes = numbers.length >= 2 ? numbers[0]! : 0;
    rows.push(
      completeRow({ date, start: times[0]!, end: times[1]!, breakMinutes, hours: 0, note: null }),
    );
  }
  return { personName: null, rows: rows.filter((r) => r.hours > 0) };
}
