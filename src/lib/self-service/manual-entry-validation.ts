export type ManualEntryInput = {
  startedAt: string;
  endedAt: string;
  breakMinutes: number;
};

export type ExistingInterval = {
  startedAt: string;
  endedAt: string;
};

export function sessionEndIsoFromWorkLine(endedAt: string, breakMinutes: number): string {
  const workEnd = Date.parse(endedAt);
  return new Date(workEnd + breakMinutes * 60_000).toISOString();
}

export function netWorkedHours(startedAt: Date, endedAt: Date, breakMinutes: number): number {
  const grossMs = endedAt.getTime() - startedAt.getTime();
  const netMs = grossMs - breakMinutes * 60_000;
  const hours = netMs / 3_600_000;
  return Math.round(hours * 100) / 100;
}

function intervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  return startA < endB && startB < endA;
}

export function validateManualEntry(
  input: ManualEntryInput,
  existing: ExistingInterval[],
): { ok: true } | { ok: false; code: "END_BEFORE_START" | "BREAK_TOO_LONG" | "OVERLAP" } {
  const start = Date.parse(input.startedAt);
  const end = Date.parse(input.endedAt);

  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return { ok: false, code: "END_BEFORE_START" };
  }

  if (input.breakMinutes < 0 || input.breakMinutes * 60_000 >= end - start) {
    return { ok: false, code: "BREAK_TOO_LONG" };
  }

  for (const interval of existing) {
    const existingStart = Date.parse(interval.startedAt);
    const existingEnd = Date.parse(interval.endedAt);
    if (!Number.isFinite(existingStart) || !Number.isFinite(existingEnd)) continue;
    if (intervalsOverlap(start, end, existingStart, existingEnd)) {
      return { ok: false, code: "OVERLAP" };
    }
  }

  return { ok: true };
}
