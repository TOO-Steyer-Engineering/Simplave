import { describe, expect, it } from "vitest";
import { updateTenantTask } from "@/lib/tasks/tenant-tasks-service";

function supabaseUpdateStub() {
  const updated: Record<string, unknown>[] = [];
  const client = {
    from: () => ({
      update: (payload: Record<string, unknown>) => {
        updated.push(payload);
        return {
          eq: () => ({
            select: () => ({
              single: () =>
                Promise.resolve({
                  data: {
                    id: "t1",
                    tenant_id: "ten",
                    title: "A",
                    description: null,
                    status: "open",
                    priority: "normal",
                    start_date: null,
                    due_date: null,
                    created_by: "u1",
                    assignee_user_id: null,
                    completed_at: null,
                    created_at: "2026-01-01",
                    updated_at: "2026-01-01",
                    linked_entity_type: null,
                    linked_entity_id: null,
                    linked_entity_label: null,
                    tags: payload.tags ?? [],
                  },
                  error: null,
                }),
            }),
          }),
        };
      },
    }),
  };
  return { client, updated };
}

describe("updateTenantTask tags", () => {
  it("schreibt normalisierte Tags", async () => {
    const { client, updated } = supabaseUpdateStub();
    const result = await updateTenantTask(client as never, "t1", { tags: ["  A  ", "a"] });
    expect(result.ok).toBe(true);
    expect(updated[0]!.tags).toEqual(["A"]);
  });

  it("schreibt nicht bei tag_too_long", async () => {
    const { client, updated } = supabaseUpdateStub();
    const result = await updateTenantTask(client as never, "t1", { tags: ["x".repeat(33)] });
    expect(result).toEqual({ ok: false, error: "tag_too_long" });
    expect(updated).toHaveLength(0);
  });
});
