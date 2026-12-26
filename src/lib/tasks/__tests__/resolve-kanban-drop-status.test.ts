import { describe, expect, it } from "vitest";
import { resolveKanbanDropStatus } from "../resolve-kanban-drop-status";

const keys = ["open", "in_progress", "done"];
const tasks = [
  { id: "task-a", status: "open" },
  { id: "task-b", status: "in_progress" },
];

describe("resolveKanbanDropStatus", () => {
  it("nimmt den Status-Key direkt", () => {
    expect(resolveKanbanDropStatus("done", tasks, keys)).toBe("done");
  });

  it("nimmt den Status der Karte unter dem Pointer", () => {
    expect(resolveKanbanDropStatus("task-b", tasks, keys)).toBe("in_progress");
  });

  it("faellt auf sortable.containerId zurueck", () => {
    expect(resolveKanbanDropStatus("unknown", tasks, keys, "open")).toBe("open");
  });

  it("ist No-Op ohne Ziel", () => {
    expect(resolveKanbanDropStatus(null, tasks, keys)).toBeNull();
    expect(resolveKanbanDropStatus("nope", tasks, keys)).toBeNull();
  });
});
