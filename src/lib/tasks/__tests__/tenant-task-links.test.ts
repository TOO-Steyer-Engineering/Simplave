import { describe, expect, it } from "vitest";
import {
  ENTITY_TASK_LINK_TYPES,
  TASK_LINK_TYPE_SELECT_ORDER,
} from "@/lib/tasks/tenant-task-links";

it("erlaubt Bezug auf Sammlungen programmatisch, nicht im Dropdown", () => {
  expect(ENTITY_TASK_LINK_TYPES).toContain("work_collection");
  expect(TASK_LINK_TYPE_SELECT_ORDER).not.toContain("work_collection");
});
