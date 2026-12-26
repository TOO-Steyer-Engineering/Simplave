export type TabIndicatorBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export const TAB_INDICATOR_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
export const TAB_INDICATOR_MS = 280;

/** Subpixel-Messungen sonst → neues Objekt → Re-Render → ResizeObserver. */
export function snapTabIndicator(raw: TabIndicatorBox): TabIndicatorBox {
  return {
    left: Math.round(raw.left),
    top: Math.round(raw.top),
    width: Math.round(raw.width),
    height: Math.round(raw.height),
  };
}

export function tabIndicatorEqual(a: TabIndicatorBox, b: TabIndicatorBox): boolean {
  return (
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height
  );
}

export function measureActiveTabIndicator(
  container: Pick<HTMLElement, "getBoundingClientRect">,
  activeEl: Pick<HTMLElement, "getBoundingClientRect"> | null,
): TabIndicatorBox | null {
  if (!activeEl) return null;
  const containerRect = container.getBoundingClientRect();
  const tabRect = activeEl.getBoundingClientRect();
  return snapTabIndicator({
    left: tabRect.left - containerRect.left,
    top: tabRect.top - containerRect.top,
    width: tabRect.width,
    height: tabRect.height,
  });
}

export function tabIndicatorTransitionStyle(prefersReducedMotion: boolean): string {
  if (prefersReducedMotion) return "none";
  const step = `${TAB_INDICATOR_MS}ms ${TAB_INDICATOR_EASE}`;
  return `left ${step}, width ${step}, top ${step}, height ${step}`;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
