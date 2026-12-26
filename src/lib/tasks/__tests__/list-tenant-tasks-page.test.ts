import { describe, expect, it } from "vitest";

import {
  appendTasksPage,
  listTenantTasksPage,
  sliceTasksPage,
  TASKS_LIST_PAGE_SIZE,
} from "@/lib/tasks/list-tenant-tasks-page";
import type { TenantTask } from "@/lib/tasks/tenant-tasks-types";

describe("sliceTasksPage", () => {
  it("schneidet auf limit und setzt hasMore", () => {
    const rows = [1, 2, 3, 4];
    expect(sliceTasksPage(rows, 3)).toEqual({ rows: [1, 2, 3], hasMore: true });
    expect(sliceTasksPage([1, 2], 3)).toEqual({ rows: [1, 2], hasMore: false });
  });

  it("exportiert Seitengröße 200", () => {
    expect(TASKS_LIST_PAGE_SIZE).toBe(200);
  });
});

function taskStub(id: string): TenantTask {
  return {
    id,
    tenantId: "tenant-1",
    title: `Task ${id}`,
    description: null,
    status: "open",
    priority: "normal",
    startDate: null,
    dueDate: null,
    createdBy: "user-1",
    assigneeUserId: null,
    completedAt: null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    linkedEntityType: null,
    linkedEntityId: null,
    linkedEntityLabel: null,
    tags: [],
  };
}

describe("appendTasksPage", () => {
  it("hängt neue Aufgaben an und dedupliziert per id", () => {
    const existing = [taskStub("a"), taskStub("b")];
    const incoming = [taskStub("b"), taskStub("c")];
    expect(appendTasksPage(existing, incoming)).toEqual([
      taskStub("a"),
      taskStub("b"),
      taskStub("c"),
    ]);
  });
});

describe("listTenantTasksPage", () => {
  it("fragt bei collectionId zuerst work_collection_items ab", async () => {
    const fromCalls: string[] = [];

    const chain = () => {
      const builder: Record<string, unknown> = {};
      const self = () => builder;
      builder.select = self;
      builder.eq = self;
      builder.order = self;
      builder.range = self;
      builder.in = self;
      builder.or = self;
      builder.then = undefined;
      return builder;
    };

    const supabase = {
      from: (table: string) => {
        fromCalls.push(table);
        const builder = chain();
        if (table === "work_collection_items") {
          builder.then = undefined;
          Object.defineProperty(builder, "then", {
            value: (resolve: (value: unknown) => void) =>
              resolve({ data: [{ item_id: "task-1" }], error: null }),
            configurable: true,
          });
        } else {
          Object.defineProperty(builder, "then", {
            value: (resolve: (value: unknown) => void) =>
              resolve({
                data: [
                  {
                    id: "task-1",
                    tenant_id: "tenant-1",
                    title: "Aufgabe",
                    description: null,
                    status: "open",
                    priority: "normal",
                    start_date: null,
                    due_date: null,
                    created_by: "user-1",
                    assignee_user_id: null,
                    completed_at: null,
                    created_at: "2026-01-01T00:00:00Z",
                    updated_at: "2026-01-01T00:00:00Z",
                    linked_entity_type: null,
                    linked_entity_id: null,
                    linked_entity_label: null,
                    tags: [],
                  },
                ],
                error: null,
              }),
            configurable: true,
          });
        }
        return builder;
      },
    };

    await listTenantTasksPage(supabase as never, "tenant-1", { collectionId: "col-1" });

    expect(fromCalls).toEqual(["work_collection_items", "tenant_tasks"]);
  });

  it("gibt bei leerer Sammlung nichts zurück ohne tenant_tasks-Query", async () => {
    const fromCalls: string[] = [];

    const supabase = {
      from: (table: string) => {
        fromCalls.push(table);
        const builder: Record<string, unknown> = {};
        const self = () => builder;
        builder.select = self;
        builder.eq = self;
        Object.defineProperty(builder, "then", {
          value: (resolve: (value: unknown) => void) => resolve({ data: [], error: null }),
          configurable: true,
        });
        return builder;
      },
    };

    const result = await listTenantTasksPage(supabase as never, "tenant-1", {
      collectionId: "col-empty",
    });

    expect(result).toEqual({ tasks: [], hasMore: false });
    expect(fromCalls).toEqual(["work_collection_items"]);
  });
});
