import { beforeEach, describe, expect, it, vi } from "vitest";
import { TENANT_TASK_STATUS_SEED } from "@/lib/tasks/tenant-task-status-catalog";

const { insert, deleteRpc, hasTenantRole, revalidatePath, updateResult } = vi.hoisted(() => ({
  insert: vi.fn(),
  deleteRpc: vi.fn(),
  hasTenantRole: vi.fn(async () => ({ data: true })),
  revalidatePath: vi.fn(),
  updateResult: { current: { data: [] as unknown[], error: null as unknown } },
}));

vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/lib/server/request-context", () => ({
  resolveEffectiveTenantId: async () => "t1",
}));

vi.mock("@/lib/database/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    rpc: (name: string) => {
      if (name === "has_tenant_role") return hasTenantRole();
      if (name === "seed_tenant_task_statuses_for_tenant") return { error: null };
      if (name === "delete_tenant_task_status") return deleteRpc();
      throw new Error(`rpc ${name}`);
    },
    from: (name: string) => {
      if (name === "tenant_task_statuses") {
        return {
          select: () => ({
            eq: () => ({
              order: () =>
                Promise.resolve({
                  data: TENANT_TASK_STATUS_SEED.map((s) => ({
                    status_key: s.statusKey,
                    label: s.label,
                    sort_order: s.sortOrder,
                    kind: s.kind,
                  })),
                  error: null,
                }),
            }),
          }),
          insert: (payload: Record<string, unknown>) => {
            insert(payload);
            return {
              select: () => ({
                single: async () => ({
                  data: {
                    status_key: payload.status_key,
                    label: payload.label,
                    sort_order: payload.sort_order,
                    kind: payload.kind,
                  },
                  error: null,
                }),
              }),
            };
          },
          update: () => ({
            eq: () => ({
              eq: () => ({
                select: () => Promise.resolve(updateResult.current),
              }),
            }),
          }),
        };
      }
      throw new Error(name);
    },
  }),
}));

import {
  createTenantTaskStatus,
  deleteTenantTaskStatus,
  renameTenantTaskStatus,
} from "../status-actions";

describe("createTenantTaskStatus", () => {
  beforeEach(() => {
    insert.mockClear();
    hasTenantRole.mockResolvedValue({ data: true });
  });

  it("lehnt ohne Admin-Rolle ab", async () => {
    hasTenantRole.mockResolvedValue({ data: false });

    const result = await createTenantTaskStatus("Review");

    expect(result).toEqual({ ok: false, error: "forbidden" });
    expect(insert).not.toHaveBeenCalled();
  });

  it("legt active-Status mit generiertem Key an", async () => {
    const result = await createTenantTaskStatus("Review");

    expect(result.ok).toBe(true);
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "active",
        status_key: "review",
        label: "Review",
        sort_order: 80,
      }),
    );
  });
});

describe("deleteTenantTaskStatus", () => {
  beforeEach(() => {
    deleteRpc.mockReset();
    revalidatePath.mockClear();
    hasTenantRole.mockResolvedValue({ data: true });
  });

  it("lehnt null-RPC-Ergebnis ab ohne Revalidate", async () => {
    deleteRpc.mockResolvedValue({ data: null, error: null });

    const result = await deleteTenantTaskStatus("question", "open");

    expect(result).toEqual({ ok: false, error: "error" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("lehnt leeres RPC-Objekt ab", async () => {
    deleteRpc.mockResolvedValue({ data: {}, error: null });

    const result = await deleteTenantTaskStatus("question", "open");

    expect(result).toEqual({ ok: false, error: "error" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("lehnt ok:false ohne error ab", async () => {
    deleteRpc.mockResolvedValue({ data: { ok: false }, error: null });

    const result = await deleteTenantTaskStatus("question", "open");

    expect(result).toEqual({ ok: false, error: "error" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("reicht RPC-Fehlercode durch", async () => {
    deleteRpc.mockResolvedValue({ data: { ok: false, error: "invalid_target" }, error: null });

    const result = await deleteTenantTaskStatus("question", "nope");

    expect(result).toEqual({ ok: false, error: "invalid_target" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("revalidiert nur bei ok:true", async () => {
    deleteRpc.mockResolvedValue({ data: { ok: true }, error: null });

    const result = await deleteTenantTaskStatus("question", "open");

    expect(result).toEqual({ ok: true });
    expect(revalidatePath).toHaveBeenCalled();
  });
});

describe("renameTenantTaskStatus", () => {
  beforeEach(() => {
    revalidatePath.mockClear();
    hasTenantRole.mockResolvedValue({ data: true });
    updateResult.current = { data: [], error: null };
  });

  it("lehnt unbekannten Key ab", async () => {
    const result = await renameTenantTaskStatus("nope", "X");

    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("revalidiert bei Treffer", async () => {
    updateResult.current = { data: [{ status_key: "open" }], error: null };

    const result = await renameTenantTaskStatus("open", "Offen");

    expect(result).toEqual({ ok: true });
    expect(revalidatePath).toHaveBeenCalled();
  });
});
