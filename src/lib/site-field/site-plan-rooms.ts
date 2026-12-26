import type { PlanGeometry } from "@/lib/projects/site-log-plan-geometry";
import type { SiteLogPhaseStatus } from "@/lib/projects/site-log-phase-progress";

/**
 * Räume auf dem Baustellenplan (Baustelle Schritt 3).
 * Ein Raum ist die Gruppe der Abschnitte mit gleicher Bezeichnung auf demselben Plan und
 * derselben Seite; je Gewerk gibt es einen Abschnitt mit eigenen Phasen.
 */

export type PlanSectionRow = {
  id: string;
  plan_id: string;
  page: number;
  geometry: PlanGeometry;
  trade: string | null;
  room: string | null;
  label: string | null;
  contractor_name: string | null;
};

export type PlanPhaseRow = {
  id: string;
  section_id: string;
  name: string;
  sort_order: number;
  status: SiteLogPhaseStatus;
  completed_at: string | null;
};

export type RoomTrade = {
  sectionId: string;
  trade: string | null;
  contractor: string | null;
  phases: PlanPhaseRow[];
  done: number;
  total: number;
};

export type PlanRoom = {
  key: string;
  planId: string;
  page: number;
  name: string;
  geometry: PlanGeometry;
  sectionIds: string[];
  trades: RoomTrade[];
  done: number;
  total: number;
};

export type RoomProgress = { done: number; total: number; inProgress: boolean };

export type RoomTone = "none" | "open" | "progress" | "done";

function normalize(value: string | null | undefined): string {
  return (value ?? "").trim().replace(/\s+/g, " ");
}

/** Anzeigename des Raums: Raum, sonst Bezeichnung, sonst Gewerk. */
export function sectionRoomName(section: Pick<PlanSectionRow, "room" | "label" | "trade">): string {
  return normalize(section.room) || normalize(section.label) || normalize(section.trade);
}

export function roomKeyOf(section: Pick<PlanSectionRow, "id" | "plan_id" | "page" | "room" | "label" | "trade">): string {
  const name = sectionRoomName(section).toLocaleLowerCase("de");
  return `${section.plan_id}:${section.page}:${name || section.id}`;
}

export function groupPlanRooms(sections: PlanSectionRow[], phases: PlanPhaseRow[]): PlanRoom[] {
  const phasesBySection = new Map<string, PlanPhaseRow[]>();
  for (const phase of phases) {
    const list = phasesBySection.get(phase.section_id) ?? [];
    list.push(phase);
    phasesBySection.set(phase.section_id, list);
  }
  const rooms = new Map<string, PlanRoom>();
  for (const section of sections) {
    const key = roomKeyOf(section);
    const sectionPhases = [...(phasesBySection.get(section.id) ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order,
    );
    const done = sectionPhases.filter((p) => p.status === "done").length;
    const trade: RoomTrade = {
      sectionId: section.id,
      trade: normalize(section.trade) || null,
      contractor: normalize(section.contractor_name) || null,
      phases: sectionPhases,
      done,
      total: sectionPhases.length,
    };
    const room = rooms.get(key);
    if (room) {
      room.sectionIds.push(section.id);
      room.trades.push(trade);
      room.done += done;
      room.total += sectionPhases.length;
    } else {
      rooms.set(key, {
        key,
        planId: section.plan_id,
        page: section.page,
        name: sectionRoomName(section),
        geometry: section.geometry,
        sectionIds: [section.id],
        trades: [trade],
        done,
        total: sectionPhases.length,
      });
    }
  }
  return [...rooms.values()];
}

/** Gewerke in der Reihenfolge, in der sie auf dem Plan zuerst vorkommen. */
export function planTrades(rooms: PlanRoom[]): string[] {
  const seen = new Map<string, string>();
  for (const room of rooms) {
    for (const trade of room.trades) {
      if (!trade.trade) continue;
      const fold = trade.trade.toLocaleLowerCase("de");
      if (!seen.has(fold)) seen.set(fold, trade.trade);
    }
  }
  return [...seen.values()];
}

/** Fortschritt eines Raums, für ein Gewerk oder (null) über alle. Null: Gewerk fehlt im Raum. */
export function roomProgress(room: PlanRoom, trade: string | null): RoomProgress | null {
  const trades = trade
    ? room.trades.filter((t) => t.trade?.toLocaleLowerCase("de") === trade.toLocaleLowerCase("de"))
    : room.trades;
  if (trades.length === 0) return null;
  let done = 0;
  let total = 0;
  let inProgress = false;
  for (const t of trades) {
    done += t.done;
    total += t.total;
    if (t.phases.some((p) => p.status === "in_progress")) inProgress = true;
  }
  return { done, total, inProgress };
}

export function progressPercent(progress: RoomProgress | null): number {
  if (!progress || progress.total === 0) return 0;
  return Math.round((progress.done / progress.total) * 100);
}

/** Färbung im Plan: weiß offen, hell getönt läuft, satt getönt fertig. */
export function roomTone(progress: RoomProgress | null): RoomTone {
  if (!progress || progress.total === 0) return "none";
  if (progress.done === progress.total) return "done";
  if (progress.done > 0 || progress.inProgress) return "progress";
  return "open";
}

/** Ein Tipp schaltet weiter: offen → läuft → fertig → offen. */
export function nextPhaseStatus(status: SiteLogPhaseStatus): SiteLogPhaseStatus {
  if (status === "open") return "in_progress";
  if (status === "in_progress") return "done";
  return "open";
}

/** Gewerk, das im Raum-Blatt zuerst steht: der Filter, sonst das erste Gewerk. */
export function focusTrade(room: PlanRoom, filter: string | null): RoomTrade | null {
  if (filter) {
    const hit = room.trades.find((t) => t.trade?.toLocaleLowerCase("de") === filter.toLocaleLowerCase("de"));
    if (hit) return hit;
  }
  return room.trades[0] ?? null;
}

/** Stelle im Plan in Prozent, auf zwei Nachkommastellen. */
export type PlanPin = { x: number; y: number; page: number };

export function clampPin(pin: PlanPin): PlanPin {
  const c = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 100) / 100;
  return { x: c(pin.x), y: c(pin.y), page: Math.max(1, Math.round(pin.page)) };
}

export function parsePin(raw: unknown): PlanPin | null {
  if (!raw || typeof raw !== "object") return null;
  const { x, y, page } = raw as Record<string, unknown>;
  if (typeof x !== "number" || typeof y !== "number") return null;
  return clampPin({ x, y, page: typeof page === "number" ? page : 1 });
}

/** Mitte eines Raums als Ersatz, wenn keine Stelle markiert wurde. */
export function roomCenter(room: Pick<PlanRoom, "geometry" | "page">): PlanPin {
  const g = room.geometry;
  return clampPin({ x: g.x + g.w / 2, y: g.y + g.h / 2, page: room.page });
}

type PinnedItem = { kind: "entry" | "task"; sectionId: string; pin: PlanPin | null; text: string };

/**
 * Eine Erfassung mit „als Aufgabe“ legt Eintrag und Aufgabe an derselben Stelle an:
 * auf dem Plan zählt dann nur die Aufgabe.
 */
export function dedupePlanItems<T extends PinnedItem>(items: T[]): T[] {
  const key = (item: T) =>
    `${item.sectionId}|${item.pin ? `${item.pin.x}:${item.pin.y}:${item.pin.page}` : "-"}|${item.text.trim().toLocaleLowerCase("de")}`;
  const taskKeys = new Set(items.filter((item) => item.kind === "task").map(key));
  return items.filter((item) => item.kind === "task" || !taskKeys.has(key(item)));
}

/** Vorlage, die für ein Gewerk vorgeschlagen wird: eigene vor System, „Standard“ zuerst. */
export function preferredTemplateOrder<T extends { name: string; isSystem: boolean }>(templates: T[]): T[] {
  const rank = (tpl: T) => (tpl.isSystem ? 2 : 0) + (/standard/i.test(tpl.name) ? 0 : 1);
  return [...templates].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "de"));
}
