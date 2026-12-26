/**
 * Tagesbericht der Baustelle (Schritt 4): Inhalt aus den Daten des Tages.
 * Reine Funktionen, damit Vorschau am Handy und PDF dasselbe zeigen.
 */

export const SITE_REPORT_PARTS = ["weather", "crew", "works", "obstructions", "tasks", "photos", "progress", "plan"] as const;
export type SiteReportPart = (typeof SITE_REPORT_PARTS)[number];

export type SiteReportCrewRow = { company: string; trade: string; persons: number; hours: number | null; own: boolean };

export type SiteReportExternalCrew = { company: string; trade: string; persons: number };

export type SiteReportEntryInput = {
  id: string;
  occurredAt: string;
  category: string;
  text: string;
  weather: string | null;
  trade: string | null;
  sectionId: string | null;
  photos: { id: string; path: string; name: string }[];
};

export type SiteReportSegmentInput = { employeeId: string; employeeName: string; startedAt: string; endedAt: string | null };

export type SiteReportRoomInfo = { room: string; trade: string | null; percent: number };

export type SiteReportPhaseInput = { sectionId: string; name: string; completedAt: string };

export type SiteReportTaskInput = {
  id: string;
  title: string;
  sectionId: string | null;
  assignee: string | null;
  dueDate: string | null;
  createdAt: string;
};

export type SiteReportInput = {
  logDate: string;
  timeZone: string;
  ownCompany: string;
  entries: SiteReportEntryInput[];
  segments: SiteReportSegmentInput[];
  rooms: Record<string, SiteReportRoomInfo>;
  phasesDone: SiteReportPhaseInput[];
  openTasks: SiteReportTaskInput[];
  externalCrew: SiteReportExternalCrew[];
  hiddenParts: string[];
  excludedPhotoIds: string[];
  weather: string | null;
  workHours: string | null;
  note: string;
  /** Jetzt, für Stempel ohne Ende (noch eingestempelt). */
  now: string;
};

export type SiteReportWorkRow = {
  /** Tagebuch-Eintrag oder Phase, aus der die Zeile stammt. */
  sourceId: string;
  no: number | null;
  time: string;
  room: string | null;
  trade: string | null;
  text: string;
  phaseDone: boolean;
};

export type SiteReportPhoto = { id: string; path: string; no: number; caption: string };

export type SiteReportModel = {
  parts: Record<SiteReportPart, boolean>;
  weather: string | null;
  workHours: string | null;
  crew: SiteReportCrewRow[];
  crewTotal: number;
  works: SiteReportWorkRow[];
  obstructions: { time: string; room: string | null; text: string }[];
  newTasks: { id: string; no: number | null; room: string | null; title: string; assignee: string | null; dueDate: string | null }[];
  openTasks: { room: string | null; title: string; assignee: string | null; dueDate: string | null }[];
  photos: SiteReportPhoto[];
  photosAvailable: number;
  progress: { room: string; trade: string | null; phase: string; percent: number }[];
  note: string;
  isEmpty: boolean;
};

function timeIn(iso: string, timeZone: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone }).format(d);
}

function dayIn(iso: string, timeZone: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
}

function roundHours(h: number): number {
  return Math.round(h * 4) / 4;
}

/** Erste Wetterangabe des Tages aus dem Tagebuch, sonst leer. */
export function weatherFromEntries(entries: Pick<SiteReportEntryInput, "weather" | "occurredAt">[]): string | null {
  const hit = [...entries]
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
    .find((e) => (e.weather ?? "").trim());
  return hit?.weather?.trim() ?? null;
}

/** Arbeitszeit aus Stempeln: erster Beginn bis letztes Ende (Ortszeit). */
export function workHoursFromSegments(segments: SiteReportSegmentInput[], timeZone: string, now: string): string | null {
  if (segments.length === 0) return null;
  const starts = segments.map((s) => s.startedAt).sort();
  const ends = segments.map((s) => s.endedAt ?? now).sort();
  return `${timeIn(starts[0], timeZone)}–${timeIn(ends[ends.length - 1], timeZone)}`;
}

export function buildSiteReportModel(input: SiteReportInput): SiteReportModel {
  const hidden = new Set(input.hiddenParts);
  const parts = Object.fromEntries(SITE_REPORT_PARTS.map((p) => [p, !hidden.has(p)])) as Record<SiteReportPart, boolean>;
  const excluded = new Set(input.excludedPhotoIds);
  const tz = input.timeZone;
  const roomOf = (sectionId: string | null) => (sectionId ? (input.rooms[sectionId] ?? null) : null);

  // Personal: eigene Leute aus der Stempeluhr (Personen und Stunden), dazu Fremdfirmen.
  const perEmployee = new Map<string, number>();
  for (const seg of input.segments) {
    const start = new Date(seg.startedAt).getTime();
    const end = new Date(seg.endedAt ?? input.now).getTime();
    if (!(end > start)) continue;
    perEmployee.set(seg.employeeId, (perEmployee.get(seg.employeeId) ?? 0) + (end - start) / 3_600_000);
  }
  const crew: SiteReportCrewRow[] = [];
  if (perEmployee.size > 0) {
    const hours = roundHours([...perEmployee.values()].reduce((a, b) => a + b, 0));
    crew.push({ company: input.ownCompany, trade: "", persons: perEmployee.size, hours, own: true });
  }
  for (const ext of input.externalCrew) {
    if (!ext.company.trim() || ext.persons <= 0) continue;
    crew.push({ company: ext.company.trim(), trade: ext.trade.trim(), persons: Math.round(ext.persons), hours: null, own: false });
  }

  // Phasen, die heute fertig wurden, je Abschnitt.
  const doneToday = input.phasesDone.filter((p) => dayIn(p.completedAt, tz) === input.logDate);
  const doneBySection = new Map<string, SiteReportPhaseInput[]>();
  for (const p of doneToday) doneBySection.set(p.sectionId, [...(doneBySection.get(p.sectionId) ?? []), p]);

  // Arbeiten in zeitlicher Folge; Einträge mit Fotos oder Raum bekommen eine Nummer.
  const entries = [...input.entries].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  let counter = 0;
  const works: SiteReportWorkRow[] = [];
  const photos: SiteReportPhoto[] = [];
  const obstructions: SiteReportModel["obstructions"] = [];
  let photosAvailable = 0;
  for (const entry of entries) {
    const info = roomOf(entry.sectionId);
    const text = entry.text.trim();
    const time = timeIn(entry.occurredAt, tz);
    if (entry.category === "obstruction") {
      obstructions.push({ time, room: info?.room ?? null, text: text || "—" });
      continue;
    }
    const selectedPhotos = entry.photos.filter((ph) => !excluded.has(ph.id));
    photosAvailable += entry.photos.length;
    const numbered = (parts.photos && selectedPhotos.length > 0) || Boolean(info);
    const no = numbered ? ++counter : null;
    works.push({ sourceId: entry.id, no, time, room: info?.room ?? null, trade: info?.trade ?? entry.trade ?? null, text: text || "—", phaseDone: false });
    if (no !== null && parts.photos) {
      for (const ph of selectedPhotos) {
        photos.push({ id: ph.id, path: ph.path, no, caption: [time, info?.room, text].filter(Boolean).join(" · ") });
      }
    }
  }
  for (const [sectionId, list] of doneBySection) {
    const info = roomOf(sectionId);
    for (const p of list) {
      works.push({ sourceId: `${sectionId}:${p.name}`, no: null, time: timeIn(p.completedAt, tz), room: info?.room ?? null, trade: info?.trade ?? null, text: p.name, phaseDone: true });
    }
  }
  works.sort((a, b) => a.time.localeCompare(b.time));

  const progress = [...doneBySection.entries()].flatMap(([sectionId, list]) => {
    const info = roomOf(sectionId);
    return list.map((p) => ({ room: info?.room ?? "—", trade: info?.trade ?? null, phase: p.name, percent: info?.percent ?? 0 }));
  });

  const taskRow = (task: SiteReportTaskInput) => ({
    room: roomOf(task.sectionId)?.room ?? null,
    title: task.title,
    assignee: task.assignee,
    dueDate: task.dueDate,
  });
  const newTasks = input.openTasks
    .filter((task) => dayIn(task.createdAt, tz) === input.logDate)
    .map((task) => ({ id: task.id, no: task.sectionId ? ++counter : null, ...taskRow(task) }));
  const openTasks = input.openTasks.map(taskRow);

  const weather = (input.weather ?? "").trim() || weatherFromEntries(input.entries);
  const workHours = (input.workHours ?? "").trim() || workHoursFromSegments(input.segments, tz, input.now);

  return {
    parts,
    weather,
    workHours,
    crew,
    crewTotal: crew.reduce((sum, row) => sum + row.persons, 0),
    works,
    obstructions,
    newTasks,
    openTasks,
    photos,
    photosAvailable,
    progress,
    note: input.note.trim(),
    isEmpty: works.length === 0 && obstructions.length === 0 && newTasks.length === 0 && crew.length === 0,
  };
}

/** Platzhalter im Mailtext: {projekt}, {datum}, {nummer}, {firma}, {absender}. */
export function fillReportMailTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(projekt|datum|nummer|firma|absender)\}/g, (_, key: string) => vars[key] ?? "");
}

export const DEFAULT_REPORT_MAIL_SUBJECT = "Bautagesbericht Nr. {nummer} vom {datum} – {projekt}";
export const DEFAULT_REPORT_MAIL_BODY =
  "Guten Tag,\n\nanbei der Bautagesbericht Nr. {nummer} vom {datum} für {projekt}.\n" +
  "Bitte prüfen, unterschreiben und unterschrieben an uns zurücksenden.\n\nViele Grüße\n{absender}\n{firma}";
