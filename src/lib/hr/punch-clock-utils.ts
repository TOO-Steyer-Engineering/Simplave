import type { PunchHistorySegment } from "@/app/(main)/dashboard/_actions/punch-clock-shared";

/** Gearbeitete Zeit heute (ohne Pausen) in Millisekunden. */
export function computeWorkedMs(
  segments: Pick<PunchHistorySegment, "segment_type" | "started_at" | "ended_at">[],
  now = Date.now()
): number {
  let worked = 0;
  for (const seg of segments) {
    if (seg.segment_type === "BREAK") continue;
    const end = seg.ended_at ? new Date(seg.ended_at).getTime() : now;
    worked += Math.max(0, end - new Date(seg.started_at).getTime());
  }
  return worked;
}

/** Dauer als `hh:mm` (z. B. Tageszähler im Widget-Header). */
export function formatDurationMs(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
