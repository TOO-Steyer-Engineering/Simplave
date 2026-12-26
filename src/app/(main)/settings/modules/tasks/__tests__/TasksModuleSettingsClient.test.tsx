/** @vitest-environment jsdom */

import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { interpolateMessage } from "@/i18n/interpolate";
import de from "@/i18n/messages/de";
import { TENANT_TASK_STATUS_SEED } from "@/lib/tasks/tenant-task-status-catalog";
import { TasksModuleSettingsClient } from "../TasksModuleSettingsClient";

function getByPath(obj: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>((cur, part) => {
    if (cur && typeof cur === "object" && part in (cur as Record<string, unknown>)) {
      return (cur as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
}

const translateDe = (key: string, vars?: Record<string, string | number>): string => {
  const value = getByPath(de, key);
  if (typeof value !== "string") return key;
  return interpolateMessage(value, vars);
};

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => translateDe,
}));

vi.mock("../actions", () => ({
  saveTasksModuleSettings: vi.fn().mockResolvedValue({ ok: true }),
}));

vi.mock("../status-actions", () => ({
  createTenantTaskStatus: vi.fn().mockResolvedValue({ ok: true, status: { statusKey: "new", label: "Neu", sortOrder: 80, kind: "active" } }),
  renameTenantTaskStatus: vi.fn().mockResolvedValue({ ok: true }),
  reorderTenantTaskStatuses: vi.fn().mockResolvedValue({ ok: true }),
  deleteTenantTaskStatus: vi.fn().mockResolvedValue({ ok: true }),
}));

describe("TasksModuleSettingsClient", () => {
  beforeEach(() => {
    refresh.mockClear();
  });

  it("zeigt aktive Status loeschbar und Systemstatus nicht", () => {
    render(
      <TasksModuleSettingsClient
        initial={{ tasks_assignment_policy: "all_members" }}
        statuses={[...TENANT_TASK_STATUS_SEED]}
        canManageStatuses
        taskCountsByStatus={{}}
      />,
    );

    expect(screen.getByText("Statusliste")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hinzufügen" })).toBeTruthy();
    expect(screen.getByDisplayValue("Erledigt")).toBeTruthy();
    const doneRow = screen.getByDisplayValue("Erledigt").closest("[data-status-key]");
    expect(doneRow?.querySelector('button')).toBeNull();
    expect(screen.getAllByRole("button", { name: "Löschen" }).length).toBeGreaterThan(0);
  });

  it("setzt beim Loeschen von Offen Ziel-Status auf In Bearbeitung", () => {
    render(
      <TasksModuleSettingsClient
        initial={{ tasks_assignment_policy: "all_members" }}
        statuses={[...TENANT_TASK_STATUS_SEED]}
        canManageStatuses
        taskCountsByStatus={{}}
      />,
    );

    const openRow = screen.getByDisplayValue("Offen").closest("[data-status-key]");
    expect(openRow).toBeTruthy();
    fireEvent.click(within(openRow as HTMLElement).getByRole("button", { name: "Löschen" }));

    expect(screen.getByRole("heading", { name: "Status löschen" })).toBeTruthy();
    const dialog = screen.getByRole("alertdialog");
    const targetSelect = within(dialog).getByRole("combobox") as HTMLSelectElement;
    expect(targetSelect.value).toBe("in_progress");
    expect(targetSelect.value).not.toBe("open");
  });

  it("blendet Anlegen-Controls ohne Manage-Recht aus", () => {
    render(
      <TasksModuleSettingsClient
        initial={{ tasks_assignment_policy: "all_members" }}
        statuses={[...TENANT_TASK_STATUS_SEED]}
        canManageStatuses={false}
        taskCountsByStatus={{}}
      />,
    );

    expect(screen.getByText("Statusliste")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Hinzufügen" })).toBeNull();
    expect(screen.queryByPlaceholderText("Neuer Status")).toBeNull();
  });
});
