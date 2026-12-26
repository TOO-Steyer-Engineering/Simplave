import { describe, expect, it, vi } from "vitest";

import { TENANT_TASK_STATUS_SEED } from "../tenant-task-status-catalog";
import { createTenantTask } from "@/lib/tasks/tenant-tasks-service";

vi.mock("../tenant-task-statuses-service", () => ({
  ensureAndLoadTenantTaskStatuses: vi.fn(async () => [...TENANT_TASK_STATUS_SEED]),
}));

/** Minimaler Supabase-Doppelgänger — merkt sich die eingefügte Zeile. */
function supabaseStub() {
  const inserted: Record<string, unknown>[] = [];
  const client = {
    from: () => ({
      insert: (payload: Record<string, unknown>) => {
        inserted.push(payload);
        return {
          select: () => ({
            single: () =>
              Promise.resolve({
                data: { id: "t1", ...payload },
                error: null,
              }),
          }),
        };
      },
    }),
  };
  return { client, inserted };
}

describe("createTenantTask", () => {
  it("defaults the status to the first active catalog entry", async () => {
    const { client, inserted } = supabaseStub();

    await createTenantTask(client as never, {
      tenantId: "tenant-1",
      createdBy: "user-1",
      title: "Ohne Status",
    });

    expect(inserted[0]!.status).toBe("open");
  });

  it("uses the given status when provided", async () => {
    const { client, inserted } = supabaseStub();

    await createTenantTask(client as never, {
      tenantId: "tenant-1",
      createdBy: "user-1",
      title: "Mit Status",
      status: "in_progress",
    });

    expect(inserted[0]!.status).toBe("in_progress");
  });

  it("returns no_active_status when the catalog has no active rows", async () => {
    const { ensureAndLoadTenantTaskStatuses } = await import("../tenant-task-statuses-service");
    vi.mocked(ensureAndLoadTenantTaskStatuses).mockResolvedValueOnce(
      TENANT_TASK_STATUS_SEED.filter((row) => row.kind !== "active"),
    );

    const { client, inserted } = supabaseStub();
    const result = await createTenantTask(client as never, {
      tenantId: "tenant-1",
      createdBy: "user-1",
      title: "Ohne aktiven Status",
    });

    expect(result).toEqual({ ok: false, error: "no_active_status" });
    expect(inserted).toHaveLength(0);
  });
});
