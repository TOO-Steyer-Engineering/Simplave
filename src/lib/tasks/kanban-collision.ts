import {
  closestCorners,
  pointerWithin,
  type CollisionDetection,
} from "@dnd-kit/core";

/**
 * Drop-Ziele sind nur Status-Spalten. Karten haben kleinere Rects und gewinnen
 * sonst closestCorners — besonders wenn die Zielspalte nach einem Filter leer ist.
 */
export function createKanbanCollisionDetection(
  catalogKeys: readonly string[],
): CollisionDetection {
  const keys = new Set(catalogKeys);
  return (args) => {
    const droppableContainers = args.droppableContainers.filter((container) =>
      keys.has(String(container.id)),
    );
    const scoped = { ...args, droppableContainers };
    const pointerHits = pointerWithin(scoped);
    if (pointerHits.length > 0) return pointerHits;
    return closestCorners(scoped);
  };
}
