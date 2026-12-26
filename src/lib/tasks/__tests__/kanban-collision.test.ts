import { closestCorners, type CollisionDetection } from "@dnd-kit/core";
import type { Active, ClientRect, DroppableContainer } from "@dnd-kit/core";
import { describe, expect, it } from "vitest";
import { createKanbanCollisionDetection } from "../kanban-collision";

const KEYS = ["open", "in_progress", "done"] as const;

function box(left: number, top: number, width: number, height: number): ClientRect {
  return { left, top, width, height, right: left + width, bottom: top + height };
}

function container(id: string): DroppableContainer {
  return {
    id,
    key: id,
    data: { current: undefined },
    disabled: false,
    node: { current: null },
    rect: { current: null },
  };
}

function fakeActive(id: string): Active {
  return {
    id,
    data: { current: undefined },
    rect: { current: { initial: null, translated: null } },
  };
}

/** Karte aus Offen, Pointer schon über der leeren Spalte In Bearbeitung. */
function emptyTargetArgs() {
  const open = box(0, 0, 260, 800);
  const inProgress = box(280, 0, 260, 800);
  const sourceCard = box(8, 40, 244, 80);
  const collisionRect = box(40, 160, 244, 80);

  return {
    active: fakeActive("task-dragged"),
    collisionRect,
    pointerCoordinates: { x: 410, y: 200 },
    droppableRects: new Map<string, ClientRect>([
      ["open", open],
      ["in_progress", inProgress],
      ["task-a", sourceCard],
    ]),
    droppableContainers: [container("open"), container("in_progress"), container("task-a")],
  };
}

describe("createKanbanCollisionDetection", () => {
  it("legt auf eine leere Zielspalte ab, auch wenn eine Quellkarte näher an den Ecken liegt", () => {
    const args = emptyTargetArgs();

    // closestCorners allein gewinnt die kleine Karte — Drop wirkt wie „nicht verschiebbar“.
    expect(closestCorners(args)[0]?.id).toBe("task-a");

    const detect: CollisionDetection = createKanbanCollisionDetection(KEYS);
    expect(detect(args)[0]?.id).toBe("in_progress");
  });

  it("trifft eine volle Zielspalte, ohne die Karte darunter als Drop-Ziel zu nutzen", () => {
    const inProgress = box(280, 0, 260, 800);
    const targetCard = box(288, 40, 244, 80);
    const detect = createKanbanCollisionDetection(KEYS);
    const collisions = detect({
      active: fakeActive("task-dragged"),
      collisionRect: box(300, 40, 244, 80),
      pointerCoordinates: { x: 410, y: 80 },
      droppableRects: new Map([
        ["in_progress", inProgress],
        ["task-b", targetCard],
      ]),
      droppableContainers: [container("in_progress"), container("task-b")],
    });
    expect(collisions[0]?.id).toBe("in_progress");
  });
});
