import type { CSSProperties } from "react";

export type PlanGeometry = { x: number; y: number; w: number; h: number };

export const MIN_SECTION_PCT = 2;

export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export function clientToPercent(
  clientX: number,
  clientY: number,
  rect: DOMRect
): { x: number; y: number } {
  return {
    x: ((clientX - rect.left) / rect.width) * 100,
    y: ((clientY - rect.top) / rect.height) * 100,
  };
}

export function clampGeometry(g: PlanGeometry, minSize = MIN_SECTION_PCT): PlanGeometry {
  const w = Math.max(minSize, Math.min(100, g.w));
  const h = Math.max(minSize, Math.min(100, g.h));
  const x = Math.max(0, Math.min(100 - w, g.x));
  const y = Math.max(0, Math.min(100 - h, g.y));
  return { x, y, w, h };
}

export function rectFromCorners(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  minSize = MIN_SECTION_PCT
): PlanGeometry {
  const x = Math.min(x1, x2);
  const y = Math.min(y1, y2);
  let w = Math.abs(x2 - x1);
  let h = Math.abs(y2 - y1);
  if (w < minSize) w = minSize;
  if (h < minSize) h = minSize;
  return clampGeometry({ x, y, w, h }, minSize);
}

export function applyMove(orig: PlanGeometry, dx: number, dy: number): PlanGeometry {
  return clampGeometry({ ...orig, x: orig.x + dx, y: orig.y + dy });
}

export function applyResize(
  orig: PlanGeometry,
  handle: ResizeHandle,
  dx: number,
  dy: number,
  minSize = MIN_SECTION_PCT
): PlanGeometry {
  let { x, y, w, h } = orig;

  if (handle.includes("e")) w = w + dx;
  if (handle.includes("w")) {
    x = x + dx;
    w = w - dx;
  }
  if (handle.includes("s")) h = h + dy;
  if (handle.includes("n")) {
    y = y + dy;
    h = h - dy;
  }

  if (w < minSize) {
    if (handle.includes("w")) x -= minSize - w;
    w = minSize;
  }
  if (h < minSize) {
    if (handle.includes("n")) y -= minSize - h;
    h = minSize;
  }

  return clampGeometry({ x, y, w, h }, minSize);
}

export const RESIZE_HANDLES: ResizeHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

export function handleCursor(handle: ResizeHandle): string {
  const map: Record<ResizeHandle, string> = {
    nw: "nwse-resize",
    n: "ns-resize",
    ne: "nesw-resize",
    e: "ew-resize",
    se: "nwse-resize",
    s: "ns-resize",
    sw: "nesw-resize",
    w: "ew-resize",
  };
  return map[handle];
}

export function handlePosition(handle: ResizeHandle): CSSProperties {
  const pos: Record<ResizeHandle, CSSProperties> = {
    nw: { left: 0, top: 0, transform: "translate(-50%, -50%)" },
    n: { left: "50%", top: 0, transform: "translate(-50%, -50%)" },
    ne: { right: 0, top: 0, transform: "translate(50%, -50%)" },
    e: { right: 0, top: "50%", transform: "translate(50%, -50%)" },
    se: { right: 0, bottom: 0, transform: "translate(50%, 50%)" },
    s: { left: "50%", bottom: 0, transform: "translate(-50%, 50%)" },
    sw: { left: 0, bottom: 0, transform: "translate(-50%, 50%)" },
    w: { left: 0, top: "50%", transform: "translate(-50%, -50%)" },
  };
  return pos[handle];
}
