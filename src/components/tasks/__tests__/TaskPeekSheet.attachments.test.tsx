/** @vitest-environment jsdom */

import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
import { loadTaskViewPayload } from "@/app/(main)/dashboard/tasks/_actions/task-attachments";
import { TENANT_TASK_STATUS_SEED } from "@/lib/tasks/tenant-task-status-catalog";
import type { TenantTaskFormInitial } from "@/lib/tasks/tenant-tasks-types";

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
  tags: [],
};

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

describe("TaskPeekSheet attachments", () => {
  it("zeigt einen Ladehinweis, solange die Anhangsliste noch nicht da ist", () => {
    vi.mocked(loadTaskViewPayload).mockReturnValue(new Promise(() => {}));
    render(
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
      />,
    );
    expect(screen.getByText("common.loading")).toBeTruthy();
  });

  it("behält den neueren Anhang, wenn ein älterer Load leer zurückkommt", async () => {
    let resolveFirst: ((value: Awaited<ReturnType<typeof loadTaskViewPayload>>) => void) | undefined;
    const first = new Promise<Awaited<ReturnType<typeof loadTaskViewPayload>>>((resolve) => {
      resolveFirst = resolve;
    });
    vi.mocked(loadTaskViewPayload)
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce({
        ok: true,
        data: {
          taskId: TASK.id,
          status: "open",
          allowedAttachmentActions: ["upload", "remove"],
          allowedCategories: ["other"],
          attachments: [
            {
              id: "att-1",
              documentType: "tenant_task",
              documentId: TASK.id,
              label: "Screenshot.png",
              fileName: "Screenshot.png",
              mimeType: "image/png",
              sizeBytes: 12,
              bucketName: null,
              objectPath: null,
              storageProvider: "unknown",
              availabilityStatus: "available",
              previewUrl: null,
              downloadUrl: null,
              uploadedAt: null,
              uploadedBy: null,
              sourceKind: "document_attachment",
              category: "other",
              categoryLabelKey: null,
              requirementCodes: [],
              isRequiredCandidate: false,
              requirementStatusSummary: null,
            },
          ],
        },
      });

    const { rerender } = render(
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
      />,
    );
    rerender(
      <TaskPeekSheet
        state={{ mode: "task", id: "bbbbbbbb-bbbb-cccc-dddd-eeeeeeeeeeee" }}
        onClose={vi.fn()}
        onOpenedTask={vi.fn()}
        task={{ ...TASK, id: "bbbbbbbb-bbbb-cccc-dddd-eeeeeeeeeeee" }}
        assigneeOptions={[]}
        linkOptions={[]}
        currentUserId="u1"
        canAssignToOthers
        canEdit
        statuses={TENANT_TASK_STATUS_SEED}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Screenshot.png" })).toBeTruthy();
    });

    resolveFirst?.({
      ok: true,
      data: {
        taskId: TASK.id,
        status: "open",
        allowedAttachmentActions: ["upload", "remove"],
        allowedCategories: ["other"],
        attachments: [],
      },
    });

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Screenshot.png" })).toBeTruthy();
    });
    expect(screen.queryByText("common.noAttachments")).toBeNull();
  });
});
