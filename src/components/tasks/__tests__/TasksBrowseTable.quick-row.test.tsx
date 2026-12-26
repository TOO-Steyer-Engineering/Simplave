/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  TasksBrowseTable,
  type TaskBrowseColumnId,
} from "@/components/tasks/TasksBrowseTable";
import { TENANT_TASK_STATUS_SEED } from "@/lib/tasks/tenant-task-status-catalog";
import type { ListBrowseTableLayout } from "@/lib/ui/list-browse-table";

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@/lib/regional/RegionalFormattersContext", () => ({
  useRegionalFormatters: () => ({
    date: (value: string) => value,
  }),
}));

vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: (props: {
    value?: string;
    onChange?: (v: string) => void;
    "aria-label"?: string;
  }) => (
    <button
      type="button"
      data-testid="task-date-picker"
      aria-label={props["aria-label"]}
      onClick={() => props.onChange?.("2026-09-11")}
    >
      {props.value || "empty"}
    </button>
  ),
}));

const COLUMN_IDS: TaskBrowseColumnId[] = [
  "id",
  "name",
  "priority",
  "assignee",
  "start",
  "due",
  "linked",
  "status",
  "tags",
  "files",
];

function mockLayout(): ListBrowseTableLayout<TaskBrowseColumnId> {
  const visibility = Object.fromEntries(COLUMN_IDS.map((id) => [id, true])) as Record<
    TaskBrowseColumnId,
    boolean
  >;
  return {
    visibility,
    setColumnVisible: vi.fn(),
    toggleableColumns: [],
    getWidth: () => 120,
    startResize: () => vi.fn(),
    visibleColumnIds: COLUMN_IDS,
    colSpan: COLUMN_IDS.length,
    tableMinWidth: 1200,
    isColumnVisible: (id: TaskBrowseColumnId) => visibility[id] ?? true,
    isLayoutCustomized: false,
    resetLayout: vi.fn(),
  };
}

function renderQuickRowTable(opts?: {
  onQuickCreate?: (title: string) => void;
  quickRowPending?: boolean;
}) {
  return render(
    <TasksBrowseTable
      tasks={[]}
      taskViewById={{}}
      assigneeOptions={[]}
      emptyMessage="empty"
      onOpenPeek={vi.fn()}
      canEditTask={() => true}
      layout={mockLayout()}
      sort={{ key: null, order: "asc" }}
      onSort={vi.fn()}
      onClearSort={vi.fn()}
      filters={{ priority: "", assignee: "", status: "" }}
      filterOptions={{
        priority: [],
        assignee: [],
        status: [],
      }}
      onFilterChange={vi.fn()}
      tagFilters={[]}
      onTagFiltersChange={vi.fn()}
      currentUserId="user-1"
      canAssignToOthers={true}
      tagSuggestions={[]}
      linkOptions={[]}
      fileSummariesByTaskId={{}}
      onFileSummaryChange={vi.fn()}
      fileLinkErrorMessage={(error) => error}
      onPatchTask={vi.fn(async () => ({ ok: true }))}
      showQuickRow
      onQuickCreate={opts?.onQuickCreate}
      quickRowPending={opts?.quickRowPending}
      statuses={TENANT_TASK_STATUS_SEED}
    />,
  );
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

describe("TasksBrowseTable quick row", () => {
  it("Enter mit Titel ruft onQuickCreate, Enter leer nicht", () => {
    const onQuickCreate = vi.fn();
    renderQuickRowTable({ onQuickCreate });

    const input = screen.getByPlaceholderText("dashboard.tasks.form.titlePlaceholder");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onQuickCreate).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "  Neue  " } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onQuickCreate).toHaveBeenCalledWith("Neue");
  });
});
