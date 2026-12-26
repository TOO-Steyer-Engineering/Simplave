/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import type { TenantTask } from "@/lib/tasks/tenant-tasks-types";

const completeDashboardTask = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("@/app/(main)/dashboard/tasks/_actions/tenant-tasks", () => ({
  completeDashboardTask: (...args: unknown[]) => completeDashboardTask(...args),
  createDashboardTask: vi.fn(),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

import { TasksWidgetBody } from "@/components/dashboard/TasksWidgetBody";

function task(id: string, title: string): TenantTask {
  return {
    id,
    title,
    description: null,
    status: "open",
    priority: "normal",
    startDate: null,
    dueDate: null,
    createdBy: "u1",
    assigneeUserId: "u1",
    completedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    linkedEntityType: null,
    linkedEntityId: null,
    linkedEntityLabel: null,
    tags: [],
  };
}

describe("TasksWidgetBody complete", () => {
  beforeEach(() => {
    completeDashboardTask.mockReset();
    refresh.mockReset();
  });

  it("removes the task from the list after Erledigt succeeds", async () => {
    completeDashboardTask.mockResolvedValue({ ok: true });

    render(
      <I18nProvider locale="de" messages={de}>
        <TasksWidgetBody
          tasks={[task("t1", "Offene Aufgabe")]}
          assigneeOptions={[]}
          currentUserId="u1"
          layout="list"
        />
      </I18nProvider>,
    );

    expect(screen.getByText("Offene Aufgabe")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: de.dashboard.tasks.complete }));

    await waitFor(() => {
      expect(screen.queryByText("Offene Aufgabe")).toBeNull();
    });
    expect(completeDashboardTask).toHaveBeenCalledWith("t1");
    expect(refresh).toHaveBeenCalled();
  });
});
