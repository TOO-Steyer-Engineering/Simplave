import { describe, expect, it, vi } from "vitest";

import { buildPlanningEntryContextActions } from "@/lib/planning/use-planning-entry-context-actions";

function build(overrides: Partial<Parameters<typeof buildPlanningEntryContextActions>[0]> = {}) {
  return buildPlanningEntryContextActions({
    canEdit: true,
    t: (key: string) => key,
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    ...overrides,
  });
}

describe("buildPlanningEntryContextActions", () => {
  it("offers edit and delete", () => {
    expect(build().map((a) => a.id)).toEqual(["edit", "set-work-line", "delete"]);
  });

  it("marks delete as destructive", () => {
    expect(build().find((a) => a.id === "delete")!.variant).toBe("destructive");
  });

  it("hides both actions without permission", () => {
    for (const action of build({ canEdit: false })) {
      expect(action.hidden).toBe(true);
    }
  });

  it("hides the work-line submenu without project or lines", () => {
    expect(build().find((a) => a.id === "set-work-line")!.hidden).toBe(true);
    expect(
      build({
        projectId: "p1",
        workLines: [{ id: "l1", label: "1. Montage" }],
      }).find((a) => a.id === "set-work-line")!.hidden,
    ).toBe(true);
  });

  it("puts positions in a submenu instead of top-level items", () => {
    const onSetWorkLine = vi.fn();
    const actions = build({
      projectId: "p1",
      currentWorkLineId: "l2",
      onSetWorkLine,
      workLines: [
        { id: "l1", label: "1. Montage" },
        { id: "l2", label: "2. Kabel" },
      ],
    });
    expect(actions.map((a) => a.id)).toEqual(["edit", "set-work-line", "delete"]);
    const submenu = actions.find((a) => a.id === "set-work-line")!;
    expect(submenu.hidden).toBe(false);
    expect(submenu.children?.map((child) => child.id)).toEqual([
      "work-line-none",
      "work-line-l1",
      "work-line-l2",
    ]);
    expect(submenu.children?.find((child) => child.id === "work-line-l2")?.checked).toBe(true);
    submenu.children?.find((child) => child.id === "work-line-l1")?.onSelect?.();
    expect(onSetWorkLine).toHaveBeenCalledWith("l1");
  });
});
