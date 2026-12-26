/** @vitest-environment jsdom */

import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TasksKanbanBoard } from "@/components/tasks/TasksKanbanBoard";
import { TasksKanbanColumn } from "@/components/tasks/TasksKanbanColumn";
import { TENANT_TASK_STATUS_SEED } from "@/lib/tasks/tenant-task-status-catalog";
import type { TenantTask } from "@/lib/tasks/tenant-tasks-types";

let isMobile = true;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => isMobile,
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/app/(main)/dashboard/tasks/_actions/tenant-tasks", () => ({
  assignDashboardTask: vi.fn(),
  setDashboardTaskPriority: vi.fn(),
  setDashboardTaskStatus: vi.fn(),
}));

const TASK: TenantTask = {
  id: "t1",
  title: "Demo",
  description: null,
  status: "open",
  priority: "normal",
  startDate: null,
  dueDate: null,
  createdBy: "user-1",
  assigneeUserId: null,
  completedAt: null,
  createdAt: "2026-08-01T00:00:00.000Z",
  updatedAt: "2026-08-01T00:00:00.000Z",
  linkedEntityType: null,
  linkedEntityId: null,
  linkedEntityLabel: null,
};

function renderBoard() {
  return render(
    <TasksKanbanBoard
      tasks={[TASK]}
      assigneeOptions={[]}
      canEditTask={() => false}
      onOpen={vi.fn()}
      onEdit={vi.fn()}
      onNewInStatus={vi.fn()}
      statuses={TENANT_TASK_STATUS_SEED}
    />,
  );
}

beforeEach(() => {
  isMobile = true;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

describe("TasksKanbanColumn rename", () => {
  const column = { status: "open" as const, tasks: [], totalCount: 0, hiddenCount: 0 };
  const columnProps = {
    column,
    assigneeOptions: [],
    canDrag: () => false,
    onOpen: vi.fn(),
    onEdit: vi.fn(),
    showLink: true,
    onStatus: vi.fn(),
    onPriority: vi.fn(),
    onAssign: vi.fn(),
    onNewInStatus: vi.fn(),
    statuses: TENANT_TASK_STATUS_SEED,
    statusLabel: "Offen",
  };

  it("schneidet Unterlängen im Spaltenkopf nicht ab", () => {
    render(
      <TasksKanbanColumn
        {...columnProps}
        statusLabel="ready zum gegentesten 8"
        canRename={false}
      />,
    );
    const label = screen.getByText("ready zum gegentesten 8");
    expect(label.className).toMatch(/\bleading-5\b/);
    expect(label.className).not.toMatch(/\bleading-none\b/);
  });

  it("erlaubt Rename nur mit canRename", () => {
    const { rerender } = render(<TasksKanbanColumn {...columnProps} canRename={false} />);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("Offen")).toBeTruthy();

    rerender(<TasksKanbanColumn {...columnProps} canRename onRename={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Offen" }));
    expect(screen.getByRole("textbox")).toBeTruthy();
  });
});

describe("TasksKanbanBoard mobile KPI strip", () => {
  it("blendet Kennzahlen auf Mobile aus", () => {
    renderBoard();
    expect(screen.queryByTestId("tasks-kanban-kpi-strip")).toBeNull();
    expect(screen.queryByRole("heading", { name: "dashboard.tasks.kanban.kpiStripTitle" })).toBeNull();
  });

  it("zeigt Kennzahlen auf Desktop als Abschnitt", () => {
    isMobile = false;
    renderBoard();
    expect(screen.queryByTestId("tasks-kanban-kpi-strip")).toBeNull();
    expect(screen.getByRole("heading", { name: "dashboard.tasks.kanban.kpiStripTitle" })).toBeTruthy();
  });
});
