/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  TasksBrowseTable,
  type TaskBrowseColumnId,
} from "@/components/tasks/TasksBrowseTable";
import type { ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { TENANT_TASK_STATUS_SEED } from "@/lib/tasks/tenant-task-status-catalog";
import type { TenantTask, TenantTaskFormInitial } from "@/lib/tasks/tenant-tasks-types";
import type { TenantTaskCellPatch } from "@/app/(main)/dashboard/tasks/_actions/tenant-tasks";
import type { CellCommitResult } from "@/components/browse/commit-editable-value";

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@/lib/regional/RegionalFormattersContext", () => ({
  useRegionalFormatters: () => ({
    date: (value: string) => value,
  }),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("@/components/files/FilesPreviewDialog", () => ({
  FilesPreviewDialog: () => null,
}));

vi.mock("@/app/(main)/dashboard/tasks/_actions/task-attachments", () => ({
  loadTaskViewPayload: vi.fn(async () => ({ ok: false })),
  uploadTaskAttachment: vi.fn(),
  uploadTaskAttachments: vi.fn(),
  removeTaskAttachment: vi.fn(),
  replaceTaskAttachment: vi.fn(),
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

const TASK: TenantTask = {
  id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  title: "Demo-Aufgabe",
  description: null,
  status: "open",
  priority: "normal",
  startDate: null,
  dueDate: "2026-09-10",
  createdBy: "user-1",
  assigneeUserId: null,
  completedAt: null,
  createdAt: "2026-08-01T00:00:00.000Z",
  updatedAt: "2026-08-01T00:00:00.000Z",
  linkedEntityType: null,
  linkedEntityId: null,
  linkedEntityLabel: null,
  tags: [],
};

const VIEW: TenantTaskFormInitial = {
  id: TASK.id,
  title: TASK.title,
  description: null,
  status: TASK.status,
  priority: TASK.priority,
  startDate: null,
  dueDate: TASK.dueDate,
  assigneeUserId: null,
  linkedEntityType: "",
  linkedEntityId: null,
  linkedEntityLabel: null,
  createdBy: TASK.createdBy,
  tags: [],
};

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

function renderTable(opts?: {
  onOpenPeek?: ReturnType<typeof vi.fn>;
  task?: TenantTask;
  tasks?: TenantTask[];
  view?: TenantTaskFormInitial;
  onPatchTask?: (taskId: string, patch: TenantTaskCellPatch) => Promise<CellCommitResult>;
  onUnlinkTask?: (taskId: string) => void;
  tagSuggestions?: string[];
  tagFilters?: string[];
  onTagFiltersChange?: (tags: string[]) => void;
}) {
  const list = opts?.tasks ?? [opts?.task ?? TASK];
  const first = list[0]!;
  const taskViewById = Object.fromEntries(
    list.map((row) => [
      row.id,
      row.id === first.id && opts?.view
        ? opts.view
        : {
            ...VIEW,
            id: row.id,
            title: row.title,
            tags: row.tags,
            dueDate: row.dueDate,
            startDate: row.startDate,
          },
    ]),
  );
  return render(
    <TasksBrowseTable
      tasks={list}
      taskViewById={taskViewById}
      assigneeOptions={[]}
      emptyMessage="empty"
      onOpenPeek={opts?.onOpenPeek ?? vi.fn()}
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
      tagFilters={opts?.tagFilters ?? []}
      onTagFiltersChange={opts?.onTagFiltersChange ?? vi.fn()}
      currentUserId="user-1"
      canAssignToOthers={true}
      tagSuggestions={opts?.tagSuggestions ?? []}
      linkOptions={[]}
      fileSummariesByTaskId={{}}
      onFileSummaryChange={vi.fn()}
      fileLinkErrorMessage={(error) => error}
      onPatchTask={opts?.onPatchTask ?? vi.fn(async () => ({ ok: true }))}
      onUnlinkTask={opts?.onUnlinkTask}
      statuses={TENANT_TASK_STATUS_SEED}
    />,
  );
}

function mockEmptySelection() {
  vi.stubGlobal("getSelection", () => ({ toString: () => "" }));
}

beforeEach(() => {
  mockEmptySelection();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = vi.fn();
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

describe("TasksBrowseTable inline", () => {
  it("ID-Zelle erlaubt Textmarkierung", () => {
    renderTable();
    const idCell = screen.getByText("AAAAAAAA");
    expect(idCell.className).toMatch(/select-text/);
    expect(idCell.className).not.toMatch(/select-none/);
  });

  it("Titel-Button erlaubt Textmarkierung", () => {
    renderTable();
    const title = screen.getByRole("button", { name: "Demo-Aufgabe" });
    expect(title.className).toMatch(/select-text/);
  });

  it("Titelklick öffnet Peek nicht bei aktiver Textmarkierung", () => {
    const onOpenPeek = vi.fn();
    vi.stubGlobal("getSelection", () => ({ toString: () => "Demo" }));
    renderTable({ onOpenPeek });

    fireEvent.click(screen.getByRole("button", { name: "Demo-Aufgabe" }));
    expect(onOpenPeek).not.toHaveBeenCalled();
  });

  it("Titelklick öffnet Peek, nicht Edit", () => {
    const onOpenPeek = vi.fn();
    renderTable({ onOpenPeek });

    const title = screen.getByRole("button", { name: "Demo-Aufgabe" });
    const row = title.closest("tr");
    expect(row).toBeTruthy();

    fireEvent.click(row!);
    expect(onOpenPeek).not.toHaveBeenCalled();

    fireEvent.click(title);
    expect(onOpenPeek).toHaveBeenCalled();
  });

  it("verwirft lokal hinzugefügte Tags beim Schließen mit Escape", () => {
    renderTable();

    const dashes = screen.getAllByText("—");
    const tagsCell = dashes[1]!;
    fireEvent.click(tagsCell);

    const input = screen.getByPlaceholderText("dashboard.tasks.tagsSearch");
    fireEvent.change(input, { target: { value: "Phantom" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getAllByText("Phantom").length).toBeGreaterThan(0);

    fireEvent.keyDown(input, { key: "Escape" });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByPlaceholderText("dashboard.tasks.tagsSearch")).toBeNull();

    fireEvent.click(tagsCell);
    expect(screen.queryByText("Phantom")).toBeNull();
  });

  it("entfernt einen Tag über den Chip und speichert das reduzierte Array", async () => {
    const onPatchTask = vi.fn(async () => ({ ok: true }));
    const tagged: TenantTask = { ...TASK, tags: ["Dringend", "Intern"] };
    renderTable({ task: tagged, onPatchTask });

    fireEvent.click(screen.getByText("Dringend, Intern"));
    fireEvent.click(screen.getAllByRole("button", { name: "dashboard.tasks.removeTag" })[0]!);

    await waitFor(() => {
      expect(onPatchTask).toHaveBeenCalledWith(TASK.id, { tags: ["Intern"] });
    });
  });

  it("übernimmt einen Vorschlags-Tag in der Zelle", async () => {
    const onPatchTask = vi.fn(async () => ({ ok: true }));
    renderTable({ onPatchTask, tagSuggestions: ["Dringend"] });

    const dashes = screen.getAllByText("—");
    fireEvent.click(dashes[1]!);
    fireEvent.click(screen.getByRole("option", { name: "Dringend" }));

    await waitFor(() => {
      expect(onPatchTask).toHaveBeenCalledWith(TASK.id, { tags: ["Dringend"] });
    });
  });

  it("öffnet ein zweites Zell-Popover und schließt das erste", () => {
    const second: TenantTask = {
      ...TASK,
      id: "bbbbbbbb-bbbb-cccc-dddd-eeeeeeeeeeee",
      title: "Zweite Aufgabe",
    };
    renderTable({ tasks: [TASK, second] });

    fireEvent.click(screen.getAllByText("—")[1]!);
    expect(screen.getByPlaceholderText("dashboard.tasks.tagsSearch")).toBeTruthy();

    fireEvent.click(screen.getAllByText("Offen")[1]!);
    expect(screen.queryByPlaceholderText("dashboard.tasks.tagsSearch")).toBeNull();
  });

  it("zeigt Verknüpfung lösen nur mit onUnlinkTask und übergibt die Aufgaben-id", () => {
    const onUnlinkTask = vi.fn();
    renderTable({ onUnlinkTask });

    fireEvent.contextMenu(screen.getByText("Demo-Aufgabe"));
    fireEvent.click(screen.getByRole("menuitem", { name: "collections.unlink" }));
    expect(onUnlinkTask).toHaveBeenCalledWith(TASK.id);
  });

  it("versteckt Verknüpfung lösen ohne onUnlinkTask", () => {
    renderTable();

    fireEvent.contextMenu(screen.getByText("Demo-Aufgabe"));
    expect(screen.queryByRole("menuitem", { name: "collections.unlink" })).toBeNull();
  });

  it("öffnet für Fällig den DatePicker, kein natives Datumsfeld", async () => {
    renderTable();
    fireEvent.click(screen.getByText("2026-09-10"));
    const duePicker = screen
      .getAllByTestId("task-date-picker")
      .find((el) => el.getAttribute("aria-label") === "dashboard.tasks.due");
    expect(duePicker).toBeTruthy();
    expect(document.querySelector('input[type="date"]')).toBeNull();
  });

  it("zeigt Beginn mit DatePicker", async () => {
    renderTable({ task: { ...TASK, startDate: "2026-09-01" } });
    fireEvent.click(screen.getByText("2026-09-01"));
    expect(screen.getAllByTestId("task-date-picker").length).toBeGreaterThan(0);
    expect(document.querySelector('input[type="date"]')).toBeNull();
  });

  it("öffnet nur ein Tag-Popover gleichzeitig", () => {
    const second: TenantTask = {
      ...TASK,
      id: "bbbbbbbb-bbbb-cccc-dddd-eeeeeeeeeeee",
      title: "Zweite Aufgabe",
      tags: ["Beta"],
    };
    renderTable({
      tasks: [
        { ...TASK, tags: ["Alpha"] },
        second,
      ],
    });

    fireEvent.click(screen.getByText("Alpha"));
    fireEvent.click(screen.getByText("Beta"));

    expect(screen.getAllByPlaceholderText("dashboard.tasks.tagsSearch")).toHaveLength(1);
  });

  it("Tag-Filter: Checkboxen bleiben im offenen Panel", () => {
    const onTagFiltersChange = vi.fn();
    renderTable({
      tagSuggestions: ["Dringend", "Intern"],
      onTagFiltersChange,
    });

    fireEvent.click(screen.getByRole("button", { name: "dashboard.tasks.table.tags" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Dringend" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Intern" }));

    expect(onTagFiltersChange).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("checkbox", { name: "Dringend" })).toBeTruthy();
  });
});
