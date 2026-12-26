import { describe, expect, it } from "vitest";
import { mapPunchState } from "@/app/(main)/dashboard/_actions/punch-clock-shared";

describe("mapPunchState", () => {
  it("normalizes an open session with an active project segment", () => {
    const raw = {
      session: { id: "s1", work_date: "2026-07-13", started_at: "2026-07-13T08:00:00Z" },
      segment: {
        id: "g1",
        segment_type: "PROJECT" as const,
        project_id: "p1",
        started_at: "2026-07-13T09:00:00Z",
      },
    };
    const projects = [{ id: "p1", code: "A", name: "Alpha" }];
    const state = mapPunchState(raw, "2026-07-13", projects);
    expect(state.session).toEqual({ id: "s1" });
    expect(state.segment).toEqual({
      segment_type: "PROJECT",
      project_id: "p1",
      started_at: "2026-07-13T09:00:00Z",
    });
    expect(state.today).toBe("2026-07-13");
    expect(state.projects).toEqual(projects);
    expect(state.segments).toEqual([]);
  });

  it("handles a clocked-out state (no session/segment)", () => {
    const state = mapPunchState({ session: null, segment: null }, "2026-07-13", []);
    expect(state.session).toBeNull();
    expect(state.segment).toBeNull();
  });

  it("passes a null project_id through unchanged (e.g. a break segment)", () => {
    const raw = {
      session: { id: "s2" },
      segment: {
        segment_type: "BREAK" as const,
        project_id: null,
        started_at: "2026-07-13T12:00:00Z",
      },
    };
    const state = mapPunchState(raw, "2026-07-13", []);
    expect(state.segment).toEqual({
      segment_type: "BREAK",
      project_id: null,
      started_at: "2026-07-13T12:00:00Z",
    });
  });
});
