export const FINANCE_BREAKDOWN_POPUP_WIDTH_PX = 320;
export const FINANCE_BREAKDOWN_OPEN_DELAY_MS = 120;
export const FINANCE_BREAKDOWN_CLOSE_DELAY_MS = 320;
const VIEWPORT_MARGIN_PX = 8;
const ROW_GAP_PX = 8;
/** Grobe Höhe für Platzierung oberhalb der Zeile, falls unten kein Platz. */
const ESTIMATED_POPUP_HEIGHT_PX = 300;

export type BreakdownPopupPosition = {
  left: number;
  top: number;
  /** CSS transform-Klassen für Ankerpunkt (horizontal zentriert). */
  transformClass: "below" | "above";
};

/** Verfügbare Viewport-Höhe für das Popup ab Ankerpunkt (px). */
export function computeBreakdownPopupAvailableHeight(
  anchor: DOMRect,
  transformClass: BreakdownPopupPosition["transformClass"],
): number {
  if (typeof window === "undefined") return 600;
  if (transformClass === "below") {
    return window.innerHeight - (anchor.bottom + ROW_GAP_PX) - VIEWPORT_MARGIN_PX;
  }
  return anchor.top - ROW_GAP_PX - VIEWPORT_MARGIN_PX;
}

export function computeBreakdownPopupPosition(
  anchor: DOMRect,
  cardWidth = FINANCE_BREAKDOWN_POPUP_WIDTH_PX,
): BreakdownPopupPosition {
  const half = cardWidth / 2;
  const maxLeft =
    typeof window !== "undefined"
      ? window.innerWidth - VIEWPORT_MARGIN_PX - half
      : anchor.left + anchor.width / 2;
  const left = Math.min(
    Math.max(anchor.left + anchor.width / 2, VIEWPORT_MARGIN_PX + half),
    maxLeft,
  );

  const spaceBelow =
    typeof window !== "undefined"
      ? window.innerHeight - anchor.bottom - VIEWPORT_MARGIN_PX
      : ESTIMATED_POPUP_HEIGHT_PX;
  const preferBelow = spaceBelow >= ESTIMATED_POPUP_HEIGHT_PX;

  if (preferBelow) {
    return {
      left,
      top: anchor.bottom + ROW_GAP_PX,
      transformClass: "below",
    };
  }

  return {
    left,
    top: anchor.top - ROW_GAP_PX,
    transformClass: "above",
  };
}

export function breakdownPopupTransformClass(transformClass: BreakdownPopupPosition["transformClass"]) {
  return transformClass === "above"
    ? "-translate-x-1/2 -translate-y-full"
    : "-translate-x-1/2";
}
