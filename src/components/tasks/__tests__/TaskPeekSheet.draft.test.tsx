/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";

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

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: {
    error: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
  },
}));

vi.mock("@/app/(main)/dashboard/tasks/_actions/tenant-tasks", () => ({
  createTaskFromDialog: vi.fn(async () => ({ ok: false })),
  updateTaskFromDialog: vi.fn(async () => ({ ok: false })),
  patchTenantTaskCell: vi.fn(async () => ({ ok: false })),
}));

vi.mock("@/app/(main)/dashboard/tasks/_actions/task-attachments", () => ({
  loadTaskViewPayload: vi.fn(async () => ({ ok: false })),
  uploadTaskAttachment: vi.fn(),
  uploadTaskAttachments: vi.fn(),
  removeTaskAttachment: vi.fn(),
  replaceTaskAttachment: vi.fn(),
}));

vi.mock("@/components/notes/EntityNotesPanel", () => ({
  EntityNotesPanel: () => <div data-testid="entity-notes-panel" />,
}));

vi.mock("@/components/files/FilesPreviewDialog", () => ({
  FilesPreviewDialog: () => null,
}));

import { TaskPeekSheet } from "@/components/tasks/TaskPeekSheet";
import { TENANT_TASK_STATUS_SEED } from "@/lib/tasks/tenant-task-status-catalog";
import type { TenantTask, TenantTaskFormInitial } from "@/lib/tasks/tenant-tasks-types";

const TASK: TenantTaskFormInitial = {
  id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  title: "Demo-Aufgabe",
  description: null,
  status: "open",
  priority: "normal",
  startDate: null,
  dueDate: null,
  assigneeUserId: null,
  linkedEntityType: "",
  linkedEntityId: null,
  linkedEntityLabel: null,
  createdBy: "u1",
  tags: ["Dringend"],
};

const CREATED_TASK: TenantTask = {
  id: "bbbbbbbb-bbbb-cccc-dddd-eeeeeeeeeeee",
  title: "Kickoff",
  description: null,
  status: "open",
  priority: "normal",
  startDate: null,
  dueDate: null,
  createdBy: "u1",
  assigneeUserId: null,
  completedAt: null,
  createdAt: "2026-09-07T00:00:00.000Z",
  updatedAt: "2026-09-07T00:00:00.000Z",
  linkedEntityType: null,
  linkedEntityId: null,
  linkedEntityLabel: null,
  tags: [],
};

function renderDraftPeek(props?: Partial<ComponentProps<typeof TaskPeekSheet>>) {
  return render(
    <TaskPeekSheet
      state={{ mode: "draft" }}
      onClose={vi.fn()}
      onOpenedTask={vi.fn()}
      task={null}
      assigneeOptions={[]}
      linkOptions={[]}
      currentUserId="u1"
      canAssignToOthers
      canEdit
      statuses={TENANT_TASK_STATUS_SEED}
      {...props}
    />,
  );
}

function renderTaskPeek(props?: Partial<ComponentProps<typeof TaskPeekSheet>>) {
  return render(
    <TaskPeekSheet
      state={{ mode: "task", id: TASK.id }}
      onClose={vi.fn()}
      onOpenedTask={vi.fn()}
      task={TASK}
      assigneeOptions={[]}
      linkOptions={[]}
      currentUserId="u1"
      canAssignToOthers
      canEdit
      statuses={TENANT_TASK_STATUS_SEED}
      {...props}
    />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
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

describe("TaskPeekSheet draft", () => {
  it("ruft Create nicht auf, wenn der Titel leer committed wird", async () => {
    const { createTaskFromDialog } = await import(
      "@/app/(main)/dashboard/tasks/_actions/tenant-tasks"
    );
    renderDraftPeek();
    const title = screen.getByPlaceholderText("dashboard.tasks.form.titlePlaceholder");
    fireEvent.blur(title);
    expect(createTaskFromDialog).not.toHaveBeenCalled();
  });

  it("ruft Create mit Kickoff auf, wenn der Titel committed wird", async () => {
    const { createTaskFromDialog } = await import(
      "@/app/(main)/dashboard/tasks/_actions/tenant-tasks"
    );
    renderDraftPeek();
    const title = screen.getByPlaceholderText("dashboard.tasks.form.titlePlaceholder");
    fireEvent.change(title, { target: { value: "Kickoff" } });
    fireEvent.blur(title);
    await waitFor(() => {
      expect(createTaskFromDialog).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Kickoff" }),
      );
    });
  });

  it("nutzt Sheet fit hug ohne Shell-Scroll", () => {
    renderDraftPeek();
    const content = document.querySelector('[data-slot="sheet-content"]');
    expect(content?.getAttribute("data-fit")).toBe("hug");
    expect(content?.className).toContain("sm:max-w-xl");
    expect(content?.className).not.toContain("overflow-y-auto");

    const header = document.querySelector('[data-slot="sheet-header"]');
    expect(header?.className).toContain("shrink-0");

    const body = content?.querySelector(".overflow-y-auto");
    expect(body).toBeTruthy();
    expect(body?.className).toContain("min-h-0");
    expect(body?.className).toContain("flex-1");
  });

  it("zeigt Titel mit Eingabe-Rand und Beschreibung doppelt so hoch", () => {
    renderDraftPeek();
    const title = screen.getByTestId("task-peek");
    expect(title.className.split(/\s+/)).toContain("border-input");
    expect(title.className.split(/\s+/)).not.toContain("border-0");

    const description = screen.getByLabelText("dashboard.tasks.form.description");
    expect(description.getAttribute("rows")).toBe("6");
    expect(description.className).toMatch(/\bmin-h-32\b/);
  });

  it("legt Priorität und Bezug-Typ in dieselbe Zweierzeile", () => {
    renderDraftPeek();
    const priorityLabel = screen.getByText("dashboard.tasks.form.priority");
    const linkTypeLabel = screen.getByText("dashboard.tasks.form.linkType");
    const priorityCell = priorityLabel.closest("label");
    const linkTypeCell = linkTypeLabel.closest("label");
    expect(priorityCell?.parentElement).toBe(linkTypeCell?.parentElement);
    expect(priorityCell?.parentElement?.className).toContain("grid-cols-2");
  });
});

describe("TaskPeekSheet tags", () => {
  it("rendert im Entwurf keinen Tag-Editor", () => {
    renderDraftPeek();
    expect(screen.queryByPlaceholderText("dashboard.tasks.tagsSearch")).toBeNull();
  });

  it("rendert im Aufgabenmodus den Tag-Editor bei canEdit", () => {
    renderTaskPeek();
    expect(screen.getByPlaceholderText("dashboard.tasks.tagsSearch")).toBeTruthy();
    expect(screen.getAllByText("Dringend").length).toBeGreaterThan(0);
  });
});

describe("TaskPeekSheet persist", () => {
  it("stellt den Titel wieder her, wenn das Update fehlschlägt", async () => {
    const { updateTaskFromDialog } = await import(
      "@/app/(main)/dashboard/tasks/_actions/tenant-tasks"
    );
    vi.mocked(updateTaskFromDialog).mockResolvedValueOnce({ ok: false, error: "generic" });
    renderTaskPeek();
    const title = screen.getByPlaceholderText("dashboard.tasks.form.titlePlaceholder");
    fireEvent.change(title, { target: { value: "Neuer Titel" } });
    fireEvent.blur(title);
    await waitFor(() => {
      expect(updateTaskFromDialog).toHaveBeenCalled();
    });
    expect((title as HTMLInputElement).value).toBe("Demo-Aufgabe");
  });

  it("stellt die Beschreibung wieder her, wenn das Update fehlschlägt", async () => {
    const { updateTaskFromDialog } = await import(
      "@/app/(main)/dashboard/tasks/_actions/tenant-tasks"
    );
    vi.mocked(updateTaskFromDialog).mockResolvedValueOnce({ ok: false, error: "generic" });
    renderTaskPeek();
    const description = screen.getByLabelText("dashboard.tasks.form.description");
    fireEvent.change(description, { target: { value: "Neue Beschreibung" } });
    fireEvent.blur(description);
    await waitFor(() => {
      expect(updateTaskFromDialog).toHaveBeenCalled();
    });
    expect((description as HTMLTextAreaElement).value).toBe("");
  });

  it("meldet die angelegte Aufgabe, bevor der Peek in den Aufgabenmodus wechselt", async () => {
    const { createTaskFromDialog } = await import(
      "@/app/(main)/dashboard/tasks/_actions/tenant-tasks"
    );
    vi.mocked(createTaskFromDialog).mockResolvedValueOnce({ ok: true, task: CREATED_TASK });
    const onTaskMutated = vi.fn();
    const onOpenedTask = vi.fn();
    renderDraftPeek({ onTaskMutated, onOpenedTask });
    const title = screen.getByPlaceholderText("dashboard.tasks.form.titlePlaceholder");
    fireEvent.change(title, { target: { value: "Kickoff" } });
    fireEvent.blur(title);
    await waitFor(() => {
      expect(onOpenedTask).toHaveBeenCalledWith(CREATED_TASK.id);
    });
    expect(onTaskMutated).toHaveBeenCalledWith(CREATED_TASK);
    expect(onTaskMutated.mock.invocationCallOrder[0]).toBeLessThan(
      onOpenedTask.mock.invocationCallOrder[0],
    );
  });

  it("schreibt erfolgreiche Zell-Patches über onTaskMutated zurück", async () => {
    const { patchTenantTaskCell } = await import(
      "@/app/(main)/dashboard/tasks/_actions/tenant-tasks"
    );
    const patched: TenantTask = {
      ...CREATED_TASK,
      id: TASK.id,
      title: TASK.title,
      startDate: "2026-09-11",
    };
    vi.mocked(patchTenantTaskCell).mockResolvedValueOnce({ ok: true, task: patched });
    const onTaskMutated = vi.fn();
    renderTaskPeek({ onTaskMutated });
    fireEvent.click(screen.getByLabelText("dashboard.tasks.form.startDate"));
    await waitFor(() => {
      expect(onTaskMutated).toHaveBeenCalledWith(patched);
    });
  });

  it("überschreibt eine lokale Beschreibung nicht, wenn sich nur die task-Identität ändert", () => {
    const { rerender } = renderTaskPeek();
    const description = screen.getByLabelText("dashboard.tasks.form.description");
    fireEvent.change(description, { target: { value: "Unsaved" } });
    rerender(
      <TaskPeekSheet
        state={{ mode: "task", id: TASK.id }}
        onClose={vi.fn()}
        onOpenedTask={vi.fn()}
        task={{ ...TASK, status: "in_progress" }}
        assigneeOptions={[]}
        linkOptions={[]}
        currentUserId="u1"
        canAssignToOthers
        canEdit
        statuses={TENANT_TASK_STATUS_SEED}
      />,
    );
    expect((description as HTMLTextAreaElement).value).toBe("Unsaved");
  });

  it("hält Felder aktiv, solange die neue Aufgabe noch nicht im Cache liegt", () => {
    render(
      <TaskPeekSheet
        state={{ mode: "task", id: CREATED_TASK.id }}
        onClose={vi.fn()}
        onOpenedTask={vi.fn()}
        task={null}
        assigneeOptions={[]}
        linkOptions={[]}
        currentUserId="u1"
        canAssignToOthers
        canEdit={false}
        statuses={TENANT_TASK_STATUS_SEED}
      />,
    );
    const title = screen.getByPlaceholderText("dashboard.tasks.form.titlePlaceholder");
    const description = screen.getByLabelText("dashboard.tasks.form.description");
    expect((title as HTMLInputElement).disabled).toBe(false);
    expect((description as HTMLTextAreaElement).disabled).toBe(false);
  });

  it("behält die während des Anlegens getippte Beschreibung nach dem Wechsel in den Aufgabenmodus", async () => {
    const { createTaskFromDialog } = await import(
      "@/app/(main)/dashboard/tasks/_actions/tenant-tasks"
    );
    let resolveCreate!: (value: { ok: true; task: TenantTask }) => void;
    vi.mocked(createTaskFromDialog).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        }),
    );
    const onOpenedTask = vi.fn();
    const { rerender } = renderDraftPeek({ onOpenedTask });
    const title = screen.getByPlaceholderText("dashboard.tasks.form.titlePlaceholder");
    fireEvent.change(title, { target: { value: "Kickoff" } });
    fireEvent.blur(title);
    const description = screen.getByLabelText("dashboard.tasks.form.description");
    fireEvent.change(description, { target: { value: "1. I" } });
    resolveCreate({ ok: true, task: CREATED_TASK });
    await waitFor(() => {
      expect(onOpenedTask).toHaveBeenCalledWith(CREATED_TASK.id);
    });
    rerender(
      <TaskPeekSheet
        state={{ mode: "task", id: CREATED_TASK.id }}
        onClose={vi.fn()}
        onOpenedTask={onOpenedTask}
        task={{
          ...TASK,
          id: CREATED_TASK.id,
          title: "Kickoff",
          description: null,
        }}
        assigneeOptions={[]}
        linkOptions={[]}
        currentUserId="u1"
        canAssignToOthers
        canEdit
        statuses={TENANT_TASK_STATUS_SEED}
      />,
    );
    expect((description as HTMLTextAreaElement).value).toBe("1. I");
    expect((description as HTMLTextAreaElement).disabled).toBe(false);
  });
});

describe("TaskPeekSheet share link", () => {
  it("zeigt den Kopieren-Button nur im Aufgabenmodus", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    renderDraftPeek();
    expect(screen.queryByRole("button", { name: "dashboard.tasks.copyLink" })).toBeNull();
    cleanup();

    renderTaskPeek();
    const copy = screen.getByRole("button", { name: "dashboard.tasks.copyLink" });
    expect(copy.className).toContain("size-8");
    expect(copy.className).not.toContain("size-7");
    fireEvent.click(copy);
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        `${window.location.origin}/dashboard/tasks?task=${TASK.id}`,
      );
    });
  });

  it("persistiert einen angeklickten Tag-Vorschlag", async () => {
    const { patchTenantTaskCell } = await import(
      "@/app/(main)/dashboard/tasks/_actions/tenant-tasks"
    );
    const patched: TenantTask = {
      ...CREATED_TASK,
      id: TASK.id,
      title: TASK.title,
      tags: ["Dringend", "Intern"],
    };
    vi.mocked(patchTenantTaskCell).mockResolvedValueOnce({ ok: true, task: patched });
    renderTaskPeek({ tagSuggestions: ["Intern"] });
    fireEvent.click(screen.getByText("Intern"));
    await waitFor(() => {
      expect(patchTenantTaskCell).toHaveBeenCalledWith(TASK.id, { tags: ["Dringend", "Intern"] });
    });
  });
});
