import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { taskShareHref } from "@/lib/tasks/task-share-url";
import { withSearchParam } from "@/lib/url/with-search-param";

const clientSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../TasksListClient.tsx"),
  "utf8",
);

describe("TasksListClient share URL", () => {
  it("schreibt task in die Query beim Öffnen und räumt sie beim Schließen", () => {
    expect(clientSource).toContain('withSearchParam(pathname, searchParams.toString(), "task", taskId)');
    expect(clientSource).toContain("replaceTaskQuery(task.id)");
    expect(clientSource).toContain("replaceTaskQuery(null)");
    expect(clientSource).toContain("onClose={closePeek}");
  });

  it("Copy-URL ist kanonisch /dashboard/tasks?task=", () => {
    expect(
      taskShareHref("https://example.test", "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"),
    ).toBe("https://example.test/dashboard/tasks?task=aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    expect(withSearchParam("/dashboard/collections/c1", "q=1", "task", "t1")).toBe(
      "/dashboard/collections/c1?q=1&task=t1",
    );
  });
});
