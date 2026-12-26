import { describe, expect, it, vi } from "vitest";

import { TENANT_TASK_STATUS_SEED } from "@/lib/tasks/tenant-task-status-catalog";
import { buildTaskContextActions } from "@/lib/tasks/use-task-context-actions";
import type { TenantTask } from "@/lib/tasks/tenant-tasks-types";

const CATALOG_WITH_REVIEW = [
  ...TENANT_TASK_STATUS_SEED.slice(0, 2),
  { statusKey: "review", label: "Review", sortOrder: 25, kind: "active" as const },
  ...TENANT_TASK_STATUS_SEED.slice(2),
];

const task = {
  id: "task-1",
  title: "Angebot prüfen",
  status: "in_progress",
  priority: "normal",
  assigneeUserId: "user-1",
  dueDate: null,
  linkedEntityType: null,
  linkedEntityId: null,
  linkedEntityLabel: null,
} as unknown as TenantTask;

function build(overrides: Partial<Parameters<typeof buildTaskContextActions>[0]> = {}) {
  return buildTaskContextActions({
    task,
    assigneeOptions: [{ userId: "user-1", displayName: "Anna" }],
    statuses: TENANT_TASK_STATUS_SEED,
    canEdit: true,
    linkedHref: null,
    t: (key: string) => key,
    onOpen: vi.fn(),
    onEdit: vi.fn(),
    onStatus: vi.fn(),
    onPriority: vi.fn(),
    onAssign: vi.fn(),
    onOpenLinked: vi.fn(),
    ...overrides,
  });
}

function byId(actions: ReturnType<typeof build>, id: string) {
  return actions.find((a) => a.id === id);
}

describe("buildTaskContextActions", () => {
  it("offers all catalog statuses", () => {
    expect(byId(build(), "status")!.children).toHaveLength(TENANT_TASK_STATUS_SEED.length);
  });

  it("uses catalog labels instead of i18n keys", () => {
    const review = byId(build({ statuses: CATALOG_WITH_REVIEW }), "status")!.children!.find(
      (c) => c.id === "status:review",
    );
    expect(review!.label).toBe("Review");
  });

  it("marks the current status as checked and disabled", () => {
    const current = byId(build(), "status")!.children!.find((c) => c.id === "status:in_progress");
    expect(current!.checked).toBe(true);
    expect(current!.disabled).toBe(true);
  });

  it("marks the current priority as checked", () => {
    const current = byId(build(), "priority")!.children!.find((c) => c.id === "priority:normal");
    expect(current!.checked).toBe(true);
  });

  it("appends an unassigned entry to the assignee submenu", () => {
    const children = byId(build(), "assignee")!.children!;
    expect(children.at(-1)!.id).toBe("assignee:none");
  });

  it("hides every mutating action when editing is not allowed", () => {
    const actions = build({ canEdit: false });
    for (const id of ["edit", "status", "priority", "assignee"]) {
      expect(byId(actions, id)!.hidden).toBe(true);
    }
    expect(byId(actions, "open")!.hidden).toBeFalsy();
  });

  it("hides the linked-record action without a link target", () => {
    expect(byId(build(), "linked")!.hidden).toBe(true);
    expect(byId(build({ linkedHref: "/dashboard/crm/leads/1" }), "linked")!.hidden).toBe(false);
  });

  it("calls onStatus with the chosen status", () => {
    const onStatus = vi.fn();
    const actions = build({ onStatus });
    byId(actions, "status")!.children!.find((c) => c.id === "status:done")!.onSelect!();
    expect(onStatus).toHaveBeenCalledWith("done");
  });

  it("wires open and edit to distinct handlers, each firing only its own", () => {
    const onOpen = vi.fn();
    const onEdit = vi.fn();
    const actions = build({ onOpen, onEdit });

    byId(actions, "open")!.onSelect!();
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onEdit).not.toHaveBeenCalled();

    byId(actions, "edit")!.onSelect!();
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
