/**
 * Zeit nachtragen ohne Netz: Einträge bleiben im Browser liegen und werden nachgesendet,
 * sobald wieder Verbindung besteht (Baustelle mit schlechtem Empfang).
 */
export type PendingManualPunch = {
  id: string;
  workDate: string;
  startedAt: string;
  endedAt: string;
  projectId: string | null;
  /** Pause in Minuten (ältere Einträge ohne Feld = 0). */
  breakMinutes?: number;
  /** Beginn der Pause (ISO); fehlt = Server legt sie in die Mitte. */
  breakStartedAt?: string | null;
  queuedAt: string;
};

export const PUNCH_OFFLINE_QUEUE_KEY = "simplave.punch.pendingManual";

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readPendingManualPunches(): PendingManualPunch[] {
  const store = storage();
  if (!store) return [];
  try {
    const raw = JSON.parse(store.getItem(PUNCH_OFFLINE_QUEUE_KEY) ?? "[]") as unknown;
    return Array.isArray(raw)
      ? raw.filter(
          (row): row is PendingManualPunch =>
            Boolean(row) &&
            typeof row === "object" &&
            typeof (row as PendingManualPunch).id === "string" &&
            typeof (row as PendingManualPunch).startedAt === "string" &&
            typeof (row as PendingManualPunch).endedAt === "string" &&
            typeof (row as PendingManualPunch).workDate === "string",
        )
      : [];
  } catch {
    return [];
  }
}

function writePending(rows: PendingManualPunch[]): boolean {
  const store = storage();
  if (!store) return false;
  try {
    if (rows.length === 0) store.removeItem(PUNCH_OFFLINE_QUEUE_KEY);
    else store.setItem(PUNCH_OFFLINE_QUEUE_KEY, JSON.stringify(rows));
    return true;
  } catch {
    return false;
  }
}

export function queueManualPunch(entry: Omit<PendingManualPunch, "id" | "queuedAt">): boolean {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return writePending([...readPendingManualPunches(), { ...entry, id, queuedAt: new Date().toISOString() }]);
}

export function removePendingManualPunch(id: string): void {
  writePending(readPendingManualPunches().filter((row) => row.id !== id));
}

/** Netzfehler statt fachlicher Ablehnung: dann zwischenspeichern statt Fehlermeldung. */
export function isNetworkFailure(error: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|connection|timeout|offline/i.test(
    message,
  );
}

/** Lokale Uhrzeit am gewählten Tag als ISO-Zeitpunkt (wie in der Zeiterfassung). */
export function combineLocalDateTime(workDate: string, time: string): string {
  const [hh, mm] = time.split(":").map((value) => parseInt(value, 10));
  const date = new Date(`${workDate}T12:00:00`);
  date.setHours(hh, mm, 0, 0);
  return date.toISOString();
}
