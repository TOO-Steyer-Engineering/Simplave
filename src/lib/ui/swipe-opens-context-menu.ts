/** Mindestweg in Pixel, bevor ein Horizontalwisch das Kontextmenü öffnet. */
export const SWIPE_OPENS_MENU_THRESHOLD_PX = 56;

/** |dx| muss mindestens so viel größer sein als |dy|, sonst gilt der Finger als Scroll. */
const SWIPE_AXIS_RATIO = 1.75;

/** 1:1-Follow wie Gmail, danach Gummi-Dämpfung. */
export const SWIPE_FOLLOW_MAX_PX = 88;
const SWIPE_FOLLOW_DAMPING = 0.28;

export const SWIPE_MENU_ANCHOR_INSET_PX = 12;

export const SWIPE_OPENS_MENU_ATTR = "data-swipe-opens-menu";

export const SWIPE_OPENS_MENU_CLASS =
  "select-none touch-pan-y [-webkit-touch-callout:none] [-webkit-user-select:none]";

export const SWIPE_OPENS_MENU_STYLE = {
  WebkitUserSelect: "none",
  userSelect: "none",
  WebkitTouchCallout: "none",
  touchAction: "pan-y",
} as const;

export type SwipeOpensMenuSide = "left" | "right";

export function swipeOpensContextMenu(
  dx: number,
  dy: number,
  thresholdPx = SWIPE_OPENS_MENU_THRESHOLD_PX,
): boolean {
  return Math.abs(dx) >= thresholdPx && Math.abs(dx) >= Math.abs(dy) * SWIPE_AXIS_RATIO;
}

/** Rechtswisch öffnet das Menü links, Linkswisch rechts. */
export function swipeOpensMenuSide(
  dx: number,
  dy: number,
  thresholdPx = SWIPE_OPENS_MENU_THRESHOLD_PX,
): SwipeOpensMenuSide | null {
  if (!swipeOpensContextMenu(dx, dy, thresholdPx)) return null;
  return dx > 0 ? "left" : "right";
}

export function swipeFollowTranslateX(dx: number, maxPx = SWIPE_FOLLOW_MAX_PX): number {
  const abs = Math.abs(dx);
  if (abs <= maxPx) return dx;
  return Math.sign(dx) * (maxPx + (abs - maxPx) * SWIPE_FOLLOW_DAMPING);
}

export function swipeMenuAnchorX(
  rect: { left: number; right: number },
  side: SwipeOpensMenuSide,
  insetPx = SWIPE_MENU_ANCHOR_INSET_PX,
): number {
  return side === "left" ? rect.left + insetPx : rect.right - insetPx;
}
