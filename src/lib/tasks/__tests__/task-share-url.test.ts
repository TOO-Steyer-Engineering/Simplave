import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { taskShareHref } from "@/lib/tasks/task-share-url";

describe("taskShareHref", () => {
  it("baut die kanonische Aufgaben-URL unabhängig von der aktuellen Route", () => {
    expect(taskShareHref("https://simplave.example.com", "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee")).toBe(
      "https://simplave.example.com/dashboard/tasks?task=aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    );
  });

  it("nutzt Routes.tasks.task", () => {
    expect(Routes.tasks.task("id-1")).toBe("/dashboard/tasks?task=id-1");
  });
});
