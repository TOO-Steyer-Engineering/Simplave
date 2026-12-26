/**
 * Zuletzt eingetragene Pause (Minuten) pro Gerät: neue Zeiteinträge starten damit,
 * in der Baustelle wie in der normalen Zeiterfassung.
 */
export const LAST_BREAK_STORAGE_KEY = "simplave.punch.lastBreakMinutes";

export function readLastBreakMinutes(): number {
  try {
    if (typeof window === "undefined") return 0;
    const raw = Number(window.localStorage.getItem(LAST_BREAK_STORAGE_KEY));
    return Number.isFinite(raw) && raw > 0 ? Math.min(Math.trunc(raw), 999) : 0;
  } catch {
    return 0;
  }
}

export function writeLastBreakMinutes(minutes: number): void {
  try {
    if (typeof window === "undefined") return;
    const value = Math.max(0, Math.min(Math.trunc(minutes) || 0, 999));
    window.localStorage.setItem(LAST_BREAK_STORAGE_KEY, String(value));
  } catch {
    // Speicher gesperrt (privater Modus): dann eben ohne Vorbelegung.
  }
}

function toMinutes(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function toTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * Vorschlag, wann die Pause beginnt: 12:00, wenn sie dort ganz in die Arbeitszeit passt,
 * sonst in der Mitte (auf 5 Minuten abgerundet). Null ohne Pause oder bei ungültigen Zeiten.
 */
export function suggestBreakStart(start: string, end: string, breakMinutes: number): string | null {
  const from = toMinutes(start);
  const to = toMinutes(end);
  if (from === null || to === null || breakMinutes <= 0 || to - from <= breakMinutes) return null;
  const noon = 12 * 60;
  if (from < noon && noon + breakMinutes < to) return toTime(noon);
  const middle = from + Math.floor((to - from - breakMinutes) / 2);
  return toTime(middle - (middle % 5));
}

/** Liegt die Pause (Beginn + Dauer) innerhalb von Von–Bis? */
export function breakFitsInside(start: string, end: string, breakStart: string, breakMinutes: number): boolean {
  const from = toMinutes(start);
  const to = toMinutes(end);
  const b = toMinutes(breakStart);
  if (from === null || to === null || b === null) return false;
  return b >= from && b + breakMinutes <= to;
}
