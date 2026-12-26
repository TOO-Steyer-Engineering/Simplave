import { describe, expect, it } from "vitest";
import {
  filterPlanningEntriesForProjectScope,
  filterPlanningPeopleForProjectScope,
  resolvePlanningSelectedProject,
  toPlanningRpcProjectId,
} from "./planning-calendar-selection";

const PROJECT_A = "11111111-1111-4111-8111-111111111111";
const PROJECT_B = "22222222-2222-4222-8222-222222222222";

describe("resolvePlanningSelectedProject", () => {
  it("keeps an accessible project query param", () => {
    expect(
      resolvePlanningSelectedProject({
        projectIdParam: PROJECT_B,
        accessibleProjectIds: [PROJECT_A, PROJECT_B],
        fallbackProjectId: PROJECT_A,
      }),
    ).toEqual({ selectedProjectId: PROJECT_B, hasNoProject: false });
  });

  it("falls back to the first accessible project when the query is empty", () => {
    expect(
      resolvePlanningSelectedProject({
        projectIdParam: "",
        accessibleProjectIds: [PROJECT_A],
        fallbackProjectId: PROJECT_A,
      }),
    ).toEqual({ selectedProjectId: PROJECT_A, hasNoProject: false });
  });

  it("treats a tenant without projects as a calendar-without-project case, not an error", () => {
    expect(
      resolvePlanningSelectedProject({
        projectIdParam: "",
        accessibleProjectIds: [],
        fallbackProjectId: undefined,
      }),
    ).toEqual({ selectedProjectId: "", hasNoProject: true });
  });
});

describe("toPlanningRpcProjectId", () => {
  it("sends null to the calendar RPC when no project exists", () => {
    expect(toPlanningRpcProjectId("")).toBeNull();
    expect(toPlanningRpcProjectId("undefined")).toBeNull();
  });

  it("forwards a valid project id", () => {
    expect(toPlanningRpcProjectId(PROJECT_A)).toBe(PROJECT_A);
  });
});

describe("filterPlanningEntriesForProjectScope", () => {
  it("keeps only entries for the scoped project", () => {
    const entries = [
      { id: "1", project_id: PROJECT_A },
      { id: "2", project_id: PROJECT_B },
      { id: "3", project_id: null },
      { id: "4", project_id: undefined },
    ];
    expect(filterPlanningEntriesForProjectScope(entries, PROJECT_A)).toEqual([
      { id: "1", project_id: PROJECT_A },
    ]);
  });

  it("returns all entries when project id is invalid", () => {
    const entries = [{ id: "1", project_id: PROJECT_A }];
    expect(filterPlanningEntriesForProjectScope(entries, "")).toEqual(entries);
  });
});

describe("filterPlanningPeopleForProjectScope", () => {
  it("keeps only project members when scoped to a project", () => {
    const people = [
      { row_id: "a", is_member: true },
      { row_id: "b", is_member: false },
      { row_id: "c", is_member: true },
    ];
    expect(filterPlanningPeopleForProjectScope(people, PROJECT_A)).toEqual([
      { row_id: "a", is_member: true },
      { row_id: "c", is_member: true },
    ]);
  });

  it("returns all people when project id is invalid", () => {
    const people = [
      { row_id: "a", is_member: false },
      { row_id: "b", is_member: true },
    ];
    expect(filterPlanningPeopleForProjectScope(people, "")).toEqual(people);
  });
});
