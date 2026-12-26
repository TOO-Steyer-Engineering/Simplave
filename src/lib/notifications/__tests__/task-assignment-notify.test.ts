import { describe, expect, it } from "vitest";
import { shouldNotifyTaskAssignee } from "@/lib/notifications/task-assignment-notify";
import { excludeActor, notificationSourceUuid } from "@/lib/notifications/notification-source-id";

describe("shouldNotifyTaskAssignee", () => {
  it("benachrichtigt nur den neuen Assignee, nicht den Actor", () => {
    expect(
      shouldNotifyTaskAssignee({
        actorUserId: "actor",
        previousAssigneeUserId: null,
        nextAssigneeUserId: "assignee",
      }),
    ).toBe(true);
    expect(
      shouldNotifyTaskAssignee({
        actorUserId: "actor",
        previousAssigneeUserId: null,
        nextAssigneeUserId: "actor",
      }),
    ).toBe(false);
  });

  it("bleibt still bei gleichem Assignee und bei Entfernen", () => {
    expect(
      shouldNotifyTaskAssignee({
        actorUserId: "actor",
        previousAssigneeUserId: "assignee",
        nextAssigneeUserId: "assignee",
      }),
    ).toBe(false);
    expect(
      shouldNotifyTaskAssignee({
        actorUserId: "actor",
        previousAssigneeUserId: "assignee",
        nextAssigneeUserId: null,
      }),
    ).toBe(false);
  });

  it("benachrichtigt bei Re-Assign an eine andere Person", () => {
    expect(
      shouldNotifyTaskAssignee({
        actorUserId: "actor",
        previousAssigneeUserId: "old",
        nextAssigneeUserId: "new",
      }),
    ).toBe(true);
  });
});

describe("notificationSourceUuid", () => {
  it("lässt eine UUID unverändert", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    expect(notificationSourceUuid(id)).toBe(id);
  });

  it("hasht zusammengesetzte Schlüssel deterministisch auf uuid", () => {
    const a = notificationSourceUuid("task-1", "user-2");
    const b = notificationSourceUuid("task-1", "user-2");
    const c = notificationSourceUuid("task-1", "user-3");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  });
});

describe("excludeActor", () => {
  it("entfernt den Actor und Duplikate", () => {
    expect(excludeActor(["a", "actor", "b", "a"], "actor")).toEqual(["a", "b"]);
  });
});
