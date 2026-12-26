export type PunchProject = { id: string; code: string; name: string };
export type PunchSegmentType = "INTERNAL" | "PROJECT" | "BREAK";

export type PunchHistorySegment = {
  id: string;
  segment_type: PunchSegmentType;
  project_id: string | null;
  started_at: string;
  ended_at: string | null;
};

export type PunchState = {
  today: string;
  session: { id: string } | null;
  segment: { segment_type: PunchSegmentType; project_id: string | null; started_at: string } | null;
  projects: PunchProject[];
  segments: PunchHistorySegment[];
};
export type PunchStateResult = ({ ok: true; employeeId: string } & PunchState) | { ok: false; error: string };
export type PunchActionResult = { ok: true } | { ok: false; error: string };

export type RawStatus = {
  session?: { id: string } | null;
  segment?: { segment_type: PunchSegmentType; project_id: string | null; started_at: string } | null;
};

/** Reine, testbare Normalisierung der RPC-Antwort. */
export function mapPunchState(raw: RawStatus | null, today: string, projects: PunchProject[]): PunchState {
  const session = raw?.session ? { id: raw.session.id } : null;
  const segment = raw?.segment
    ? {
        segment_type: raw.segment.segment_type,
        project_id: raw.segment.project_id ?? null,
        started_at: raw.segment.started_at,
      }
    : null;
  return { today, session, segment, projects, segments: [] };
}
