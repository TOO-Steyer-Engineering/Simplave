import { describe, expect, it } from "vitest";

import { everydayProjectActions } from "../atlas-project-actions";

describe("everydayProjectActions", () => {
  it("bietet Anlegen, Dokumente aus Projekt und Aufgabe am Projekt", () => {
    const ids = everydayProjectActions().map((a) => a.id);
    expect(ids).toEqual([
      "project-create",
      "project-offer",
      "project-invoice",
      "project-task",
      "project-milestone",
    ]);
    const offer = everydayProjectActions().find((a) => a.id === "project-offer");
    expect(offer?.followUp.kind).toBe("document_create");
    expect(offer?.followUp.documentType).toBe("offer");
    const task = everydayProjectActions().find((a) => a.id === "project-task");
    expect(task?.followUp.kind).toBe("open_dialog");
    expect(task?.followUp.dialogId).toBe("task_create");
    expect(task?.followUp.dialogPrefill?.linkedEntityType).toBe("project");
  });
});
