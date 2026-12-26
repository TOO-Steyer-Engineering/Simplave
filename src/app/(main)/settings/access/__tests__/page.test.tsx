import { describe, expect, it, vi } from "vitest";

const { loadManagedUserAdminPage } = vi.hoisted(() => ({
  loadManagedUserAdminPage: vi.fn(),
}));

vi.mock("@/lib/settings/managed-user-admin.server", () => ({
  loadManagedUserAdminPage,
}));

vi.mock("../AccessClient", () => ({
  AccessClient: () => null,
}));

vi.mock("@/lib/database/server", () => ({
  createClient: vi.fn().mockResolvedValue({
    from: (table: string) => {
      if (table === "tenant_tasks") {
        return {
          select: () => ({
            eq: () => Promise.resolve({ data: [] }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: vi
              .fn()
              .mockResolvedValue({ data: { tasks_assignment_policy: "all_members" } }),
          }),
        }),
      };
    },
    rpc: vi.fn().mockImplementation((name: string) => {
      if (name === "has_tenant_role") return Promise.resolve({ data: true });
      if (name === "seed_tenant_task_statuses_for_tenant") return Promise.resolve({ data: null });
      return Promise.resolve({ data: null });
    }),
  }),
}));

vi.mock("@/lib/tasks/tenant-task-statuses-service", () => ({
  ensureAndLoadTenantTaskStatuses: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/i18n/server", () => ({
  getServerTranslator: vi.fn().mockResolvedValue({ t: (key: string) => key }),
}));

vi.mock("@/lib/server/sessionTenant", () => ({
  getSessionTenantId: vi.fn().mockResolvedValue("tenant-1"),
}));

import AccessSettingsPage from "../page";

describe("AccessSettingsPage", () => {
  it("preserves an empty URL user selection for the mobile list view", async () => {
    loadManagedUserAdminPage.mockResolvedValue({
      actorUserId: "u1",
      users: [],
      roles: [],
      selectedUser: {
        id: "u1",
        accessRows: [],
      },
      employeeFormOptions: null,
    });

    const page = await AccessSettingsPage({
      searchParams: Promise.resolve({}),
    });
    // Kinder: optionaler Hinweis auf offene Passwort-Anfragen, dann der Client.
    const children = [page.props.children].flat();
    const client = children.find((child) => child?.props?.params);

    expect(client.props.params.userId).toBe("");
  });
});
