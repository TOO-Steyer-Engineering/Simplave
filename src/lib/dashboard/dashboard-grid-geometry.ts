import { DASHBOARD_GRID_MARGIN, DASHBOARD_ROW_HEIGHT } from "@/lib/dashboard/dashboard-layout";

export type GridRect = {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type PackedWidget<T extends GridRect> = T & { placed: boolean };

const ROW_PITCH = DASHBOARD_ROW_HEIGHT + DASHBOARD_GRID_MARGIN;

/** Desktop darf GridStack erst nach dem einmaligen Viewport-Pack mounten. */
export function canMountDashboardGrid(isDesktop: boolean, packDone: boolean): boolean {
  return !isDesktop || packDone;
}

/** Aktuelle Overflow-IDs — ersetzt die Menge, fügt nicht nur hinzu. */
export function unplacedIdsFromLayout(
  items: ReadonlyArray<Pick<GridRect, "i" | "y" | "h">>,
  maxRow: number
): string[] {
  if (maxRow <= 0) return [];
  return items.filter((item) => item.y + item.h > maxRow).map((item) => item.i);
}

/** Leeres sichtbares Board bei vorhandenen Widgets: Viewport-Sperre lösen. */
export function shouldRelaxViewportLock(placedCount: number, totalCount: number): boolean {
  return totalCount > 0 && placedCount === 0;
}

export function computeMaxRows(heightPx: number): number {
  if (!Number.isFinite(heightPx) || heightPx <= 0) return 1;
  // GridStack 13: container height = rows * cellHeight. cellHeight is the full pitch.
  return Math.max(1, Math.floor(heightPx / ROW_PITCH));
}

/** GridStack-cellHeight = volle Zeilensteigung, Restpixel auf die Zeilen verteilt. */
export function computeFilledCellHeight(heightPx: number, maxRow: number): number {
  if (!Number.isFinite(heightPx) || heightPx <= 0 || maxRow < 1) return ROW_PITCH;
  return Math.max(ROW_PITCH, Math.floor(heightPx / maxRow));
}

/** Sichtbare Resthöhe unterhalb der Canvas-Oberkante im Shell-Scrollport. */
export function remainingBoardHeight(parentClientHeight: number, canvasOffsetTop: number): number {
  if (!Number.isFinite(parentClientHeight) || parentClientHeight <= 0) return 0;
  return Math.max(0, Math.floor(parentClientHeight - Math.max(0, canvasOffsetTop)));
}

export function rectsOverlap(
  a: Pick<GridRect, "x" | "y" | "w" | "h">,
  b: Pick<GridRect, "x" | "y" | "w" | "h">
): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function findFirstFit(
  items: ReadonlyArray<Pick<GridRect, "i" | "x" | "y" | "w" | "h">>,
  w: number,
  h: number,
  cols: number,
  maxRow: number,
  ignoreId?: string
): { x: number; y: number } | null {
  if (w < 1 || h < 1 || w > cols) return null;

  const occupants = items.filter((item) => item.i !== ignoreId);
  const unlimited = !Number.isFinite(maxRow) || maxRow <= 0;
  if (!unlimited && h > maxRow) return null;

  const lastY = unlimited
    ? occupants.reduce((max, item) => Math.max(max, item.y + item.h), 0)
    : maxRow - h;

  for (let y = 0; y <= lastY; y += 1) {
    for (let x = 0; x <= cols - w; x += 1) {
      const candidate = { x, y, w, h };
      if (!occupants.some((item) => rectsOverlap(candidate, item))) {
        return { x, y };
      }
    }
  }

  return null;
}

export function layoutExceedsMaxRow(
  items: ReadonlyArray<Pick<GridRect, "y" | "h">>,
  maxRow: number
): boolean {
  return items.some((item) => item.y + item.h > maxRow);
}

export function packIntoViewport<T extends GridRect>(
  items: readonly T[],
  cols: number,
  maxRow: number
): PackedWidget<T>[] {
  const ordered = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  const placed: GridRect[] = [];
  const result: PackedWidget<T>[] = [];

  for (const item of ordered) {
    const fit = findFirstFit(placed, item.w, item.h, cols, maxRow);
    if (!fit) {
      result.push({ ...item, placed: false });
      continue;
    }
    const next = { ...item, x: fit.x, y: fit.y, placed: true };
    placed.push(next);
    result.push(next);
  }

  return result;
}
