import { describe, expect, it } from "vitest";
import {
  draftToCreateInput,
  emptyTaskPeekDraft,
  titleCommitCreatesTask,
} from "@/lib/tasks/task-peek-draft";

describe("task-peek-draft", () => {
  it("legt ohne getrimmten Titel nicht an", () => {
    expect(titleCommitCreatesTask("")).toBe(false);
    expect(titleCommitCreatesTask("   ")).toBe(false);
  });

  it("legt mit Titel an und nimmt lokale Felder mit", () => {
    expect(titleCommitCreatesTask(" Briefing ")).toBe(true);
    const draft = emptyTaskPeekDraft({
      status: "in_progress",
      linkedEntityType: "project",
      linkedEntityId: "p1",
      linkedEntityLabel: "Alpha",
    });
    draft.title = " Briefing ";
    draft.description = "  ";
    draft.dueDate = "2026-09-10";
    draft.priority = "high";
    expect(draftToCreateInput(draft)).toEqual({
      title: "Briefing",
      description: null,
      priority: "high",
      startDate: null,
      dueDate: "2026-09-10",
      assigneeUserId: null,
      linkedEntityType: "project",
      linkedEntityId: "p1",
      linkedEntityLabel: "Alpha",
      status: "in_progress",
    });
  });
});
