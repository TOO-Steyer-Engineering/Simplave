/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TaskStatusSelectItems } from "@/components/tasks/TaskStatusSelectItems";
import { TENANT_TASK_STATUS_SEED } from "@/lib/tasks/tenant-task-status-catalog";

describe("TaskStatusSelectItems", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("zeigt die Aufgabenanzahl neben jedem Status", () => {
    render(
      <Select defaultOpen value="open">
        <SelectTrigger>
          <SelectValue>Offen</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <TaskStatusSelectItems
            statuses={TENANT_TASK_STATUS_SEED}
            counts={{
              open: 4,
              in_progress: 2,
              question: 0,
              waiting: 1,
              deferred: 0,
              done: 3,
              cancelled: 0,
            }}
            t={(key) => key}
          />
        </SelectContent>
      </Select>,
    );

    expect(screen.getByRole("option", { name: /Offen/ }).textContent).toContain("4");
    expect(screen.getByRole("option", { name: /In Bearbeitung/ }).textContent).toContain("2");
    expect(screen.getByRole("option", { name: /Rückfrage/ }).textContent).toContain("0");
    expect(screen.getByRole("combobox").textContent).toContain("Offen");
    expect(screen.getByRole("combobox").textContent).not.toContain("4");
  });
});
