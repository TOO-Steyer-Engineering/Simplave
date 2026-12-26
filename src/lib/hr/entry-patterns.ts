/**
 * Arbeitsmuster für neue Zeiteinträge: zuletzt gebuchtes Projekt und die übliche Zeit je Projekt
 * (Baustelle und Büro haben jeweils eigene, aber untereinander gleiche Zeiten). Gemerkt pro Gerät,
 * ergänzt um die schon geladenen Einträge (Datenbank) – so passt der Vorschlag auch am neuen Gerät.
 */
import { readLastBreakMinutes } from "@/lib/hr/last-break";

export const ENTRY_PATTERN_STORAGE_KEY = "simplave.punch.entryPatterns";
export const LAST_PROJECT_STORAGE_KEY = "simplave.punch.lastProjectId";
const MAX_REMEMBERED = 40;

export type EntryPattern = {
  /** null = intern/Büro */
  projectId: string | null;
  start: string;
  end: string;
  breakMinutes: number;
};

export type EntrySuggestion = { start: string; end: string; breakMinutes: number };

const TIME = /^\d{2}:\d{2}$/;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isPattern(value: unknown): value is EntryPattern {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    (v.projectId === null || typeof v.projectId === "string") &&
    typeof v.start === "string" &&
    TIME.test(v.start) &&
    typeof v.end === "string" &&
    TIME.test(v.end) &&
    typeof v.breakMinutes === "number"
  );
}

export function readRememberedPatterns(): EntryPattern[] {
  const store = storage();
  if (!store) return [];
  try {
    const parsed: unknown = JSON.parse(store.getItem(ENTRY_PATTERN_STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isPattern) : [];
  } catch {
    return [];
  }
}

/** Nach dem Speichern eines Eintrags: Muster und letztes Projekt merken. */
export function rememberEntry(entry: EntryPattern): void {
  const store = storage();
  if (!store || !TIME.test(entry.start) || !TIME.test(entry.end)) return;
  try {
    const next = [entry, ...readRememberedPatterns()].slice(0, MAX_REMEMBERED);
    store.setItem(ENTRY_PATTERN_STORAGE_KEY, JSON.stringify(next));
    store.setItem(LAST_PROJECT_STORAGE_KEY, entry.projectId ?? "");
  } catch {
    // Speicher gesperrt: ohne Vorschlag weiter.
  }
}

/** Zuletzt gebuchtes Projekt: "" = intern, null = noch nichts gemerkt. */
export function readLastProjectId(): string | null {
  const store = storage();
  if (!store) return null;
  try {
    return store.getItem(LAST_PROJECT_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Häufigster Wert; bei Gleichstand der jüngste (Liste ist neueste zuerst). */
function mostCommon<T>(values: T[]): T | undefined {
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: T | undefined;
  let bestCount = 0;
  for (const v of values) {
    const c = counts.get(v) ?? 0;
    if (c > bestCount) {
      best = v;
      bestCount = c;
    }
  }
  return best;
}

/**
 * Übliche Zeiten für ein Projekt (null = intern): häufigster Beginn, häufigstes Ende und häufigste
 * Pause aus den letzten Einträgen dieses Projekts; sonst aus allen; sonst 07:00–16:00.
 * `history` (neueste zuerst) kommt aus den geladenen Einträgen und zählt vor dem Gerätespeicher.
 */
export function suggestEntry(
  projectId: string | null,
  history: EntryPattern[] = [],
  remembered: EntryPattern[] = readRememberedPatterns(),
): EntrySuggestion {
  const all = [...history, ...remembered];
  const same = all.filter((p) => (p.projectId ?? null) === (projectId ?? null)).slice(0, 15);
  const pool = same.length > 0 ? same : all.slice(0, 15);
  if (pool.length === 0) return { start: "07:00", end: "16:00", breakMinutes: readLastBreakMinutes() };
  return {
    start: mostCommon(pool.map((p) => p.start)) ?? "07:00",
    end: mostCommon(pool.map((p) => p.end)) ?? "16:00",
    breakMinutes: mostCommon(pool.map((p) => p.breakMinutes)) ?? 0,
  };
}
