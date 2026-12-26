export const ORG_CHART_MIN_SCALE = 0.3;
export const ORG_CHART_MAX_SCALE = 2;
/** 1:1 — Karten-`text-sm` entspricht der Tab-Leiste (`SHELL_TAB_CHROME_ITEM_CLASS`). */
export const ORG_CHART_NATIVE_SCALE = 1;

export type OrgChartTransform = { x: number; y: number; scale: number };

export function clampOrgChartScale(scale: number): number {
  return Math.min(ORG_CHART_MAX_SCALE, Math.max(ORG_CHART_MIN_SCALE, scale));
}

type PlaceArgs = {
  viewportWidth: number;
  viewportHeight: number;
  contentWidth: number;
  contentHeight: number;
  padding: number;
  mode: "native" | "fit";
  maxFitScale: number;
};

export function computeOrgChartPlacement(args: PlaceArgs): OrgChartTransform | null {
  const {
    viewportWidth,
    viewportHeight,
    contentWidth,
    contentHeight,
    padding,
    mode,
    maxFitScale,
  } = args;
  if (contentWidth === 0 || contentHeight === 0) return null;
  const availableWidth = viewportWidth - padding * 2;
  const availableHeight = viewportHeight - padding * 2;
  const scale =
    mode === "native"
      ? ORG_CHART_NATIVE_SCALE
      : clampOrgChartScale(
          Math.min(availableWidth / contentWidth, availableHeight / contentHeight, maxFitScale),
        );
  return {
    scale,
    x: (viewportWidth - contentWidth * scale) / 2,
    y: padding,
  };
}
