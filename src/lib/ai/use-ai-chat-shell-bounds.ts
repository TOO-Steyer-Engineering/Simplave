"use client";

import * as React from "react";
import { MOBILE_APP_STAGE_ATTR } from "@/lib/ui/mobile-viewport";

export type AiChatShellBounds = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
};

const HEADER_HEIGHT_PX = 41;
const MARGIN_PX = 16;

export const DEFAULT_AI_CHAT_SHELL_BOUNDS: AiChatShellBounds = {
  left: 0,
  top: HEADER_HEIGHT_PX,
  right: 0,
  bottom: 0,
  width: 0,
  height: 0,
};

function snapBounds(raw: AiChatShellBounds): AiChatShellBounds {
  return {
    left: Math.round(raw.left),
    top: Math.round(raw.top),
    right: Math.round(raw.right),
    bottom: Math.round(raw.bottom),
    width: Math.round(raw.width),
    height: Math.round(raw.height),
  };
}

function measureBounds(): AiChatShellBounds {
  if (typeof window === "undefined") {
    return DEFAULT_AI_CHAT_SHELL_BOUNDS;
  }

  const stage = document.querySelector(`[${MOBILE_APP_STAGE_ATTR}]`);
  const inset = document.querySelector('[data-slot="sidebar-inset"]');
  const stageRect = stage?.getBoundingClientRect();
  const insetRect = inset?.getBoundingClientRect();
  const primary = stageRect ?? insetRect;
  const visual = window.visualViewport;

  const left = primary?.left ?? 0;
  const top = Math.max(primary?.top ?? HEADER_HEIGHT_PX, visual?.offsetTop ?? 0);
  const right = primary?.right ?? window.innerWidth;
  // Stage sits above the phone dock. Overlay height must cover that dock,
  // but stay inside the visual viewport so the keyboard does not hide Atlas.
  const layoutBottom = stageRect
    ? (insetRect?.bottom ?? window.innerHeight)
    : (primary?.bottom ?? window.innerHeight);
  const visualBottom = visual ? visual.offsetTop + visual.height : layoutBottom;
  const bottom = Math.min(layoutBottom, visualBottom);
  const width = Math.max(0, right - left);
  const height = Math.max(0, bottom - top);

  return snapBounds({ left, top, right, bottom, width, height });
}

export function measureAiChatShellBounds(): AiChatShellBounds {
  return measureBounds();
}

/**
 * Phone/Tablet-Fill: `100lvh` bleibt stehen, wenn die Tastatur aufgeht.
 * `100dvh` würde Overlay und Nachrichtenzeile nach oben stauchen.
 */
export function fillChatStageShellStyle(bounds: AiChatShellBounds): React.CSSProperties {
  return {
    top: 0,
    bottom: 0,
    left: bounds.left,
    width: Math.max(bounds.width, 320),
    height: "100lvh",
    maxHeight: "100lvh",
  };
}

function boundsEqual(a: AiChatShellBounds, b: AiChatShellBounds): boolean {
  return (
    a.left === b.left &&
    a.top === b.top &&
    a.right === b.right &&
    a.bottom === b.bottom &&
    a.width === b.width &&
    a.height === b.height
  );
}

/** Visible main-shell content area (SidebarInset). */
export function useAiChatShellBounds(enabled: boolean): AiChatShellBounds {
  const [bounds, setBounds] = React.useState(DEFAULT_AI_CHAT_SHELL_BOUNDS);
  const boundsRef = React.useRef(bounds);
  boundsRef.current = bounds;

  React.useLayoutEffect(() => {
    if (!enabled) return;

    let rafId = 0;

    const commit = () => {
      rafId = 0;
      const next = measureBounds();
      if (boundsEqual(boundsRef.current, next)) return;
      boundsRef.current = next;
      setBounds(next);
    };

    const schedule = () => {
      if (rafId !== 0) return;
      rafId = requestAnimationFrame(commit);
    };

    commit();

    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);

    const inset = document.querySelector(`[${MOBILE_APP_STAGE_ATTR}], [data-slot="sidebar-inset"]`);
    const sidebarGap = document.querySelector('[data-slot="sidebar-gap"]');
    const chromeDock = document.querySelector("[data-mobile-chrome-dock]");

    const ro =
      typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    if (ro && inset) ro.observe(inset);
    if (ro && sidebarGap) ro.observe(sidebarGap);
    if (ro && chromeDock) ro.observe(chromeDock);

    return () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
      ro?.disconnect();
    };
  }, [enabled]);

  return enabled ? bounds : DEFAULT_AI_CHAT_SHELL_BOUNDS;
}

export function clampPanelPosition(
  x: number,
  y: number,
  panelWidth: number,
  panelHeight: number,
  bounds: AiChatShellBounds,
): { x: number; y: number } {
  const minX = bounds.left + MARGIN_PX;
  const minY = bounds.top + MARGIN_PX;
  const maxX = Math.max(minX, bounds.right - panelWidth - MARGIN_PX);
  const maxY = Math.max(minY, bounds.bottom - panelHeight - MARGIN_PX);
  return {
    x: Math.min(Math.max(x, minX), maxX),
    y: Math.min(Math.max(y, minY), maxY),
  };
}

export function defaultCompactPosition(
  panelWidth: number,
  panelHeight: number,
  bounds: AiChatShellBounds,
  isMobile = false,
): { x: number; y: number } {
  const margin = isMobile ? AI_CHAT_MOBILE_MARGIN_PX : MARGIN_PX;
  const x = isMobile
    ? bounds.left + margin
    : bounds.right - panelWidth - margin;
  const y = bounds.bottom - panelHeight - margin;
  return clampPanelPosition(x, y, panelWidth, panelHeight, bounds);
}

export const AI_CHAT_PANEL_WIDTH_PX = 380;
export const AI_CHAT_COMPACT_DEFAULT_HEIGHT_PX = 480;
export const AI_CHAT_COMPACT_MAX_HEIGHT_RATIO = 0.72;
export const AI_CHAT_PANEL_MIN_WIDTH_PX = 410;
export const AI_CHAT_PANEL_MIN_HEIGHT_PX = 548;
export const AI_CHAT_MOBILE_MARGIN_PX = 8;

export type AiChatPanelSize = { width: number; height: number };

const DEFAULT_PANEL_MIN_SIZE: AiChatPanelSize = {
  width: AI_CHAT_PANEL_MIN_WIDTH_PX,
  height: AI_CHAT_PANEL_MIN_HEIGHT_PX,
};

export function maxPanelSize(
  bounds: AiChatShellBounds,
  margin = MARGIN_PX,
  min: AiChatPanelSize = DEFAULT_PANEL_MIN_SIZE,
): AiChatPanelSize {
  return {
    width: Math.max(min.width, bounds.width - margin * 2),
    height: Math.max(min.height, bounds.height - margin * 2),
  };
}

export function clampPanelSize(
  width: number,
  height: number,
  bounds: AiChatShellBounds,
  margin = MARGIN_PX,
  min: AiChatPanelSize = DEFAULT_PANEL_MIN_SIZE,
): AiChatPanelSize {
  const max = maxPanelSize(bounds, margin, min);
  return {
    width: Math.min(Math.max(width, min.width), max.width),
    height: Math.min(Math.max(height, min.height), max.height),
  };
}

export function clampPanelSizeAtPosition(
  width: number,
  height: number,
  x: number,
  y: number,
  bounds: AiChatShellBounds,
  margin = MARGIN_PX,
  min: AiChatPanelSize = DEFAULT_PANEL_MIN_SIZE,
): AiChatPanelSize {
  const maxW = Math.max(min.width, bounds.right - x - margin);
  const maxH = Math.max(min.height, bounds.bottom - y - margin);
  return {
    width: Math.min(Math.max(width, min.width), maxW),
    height: Math.min(Math.max(height, min.height), maxH),
  };
}

export function defaultCompactSize(bounds: AiChatShellBounds, isMobile: boolean): AiChatPanelSize {
  const max = maxPanelSize(bounds, isMobile ? AI_CHAT_MOBILE_MARGIN_PX : MARGIN_PX);
  const margin = isMobile ? AI_CHAT_MOBILE_MARGIN_PX : MARGIN_PX;

  if (isMobile) {
    return clampPanelSize(
      Math.min(max.width, bounds.width - margin * 2),
      Math.min(max.height, Math.round(bounds.height * 0.55)),
      bounds,
      margin,
    );
  }

  const preferredHeight = Math.min(
    AI_CHAT_COMPACT_DEFAULT_HEIGHT_PX,
    Math.round(bounds.height * AI_CHAT_COMPACT_MAX_HEIGHT_RATIO),
  );

  return clampPanelSize(
    Math.min(AI_CHAT_PANEL_WIDTH_PX, max.width),
    preferredHeight,
    bounds,
    margin,
  );
}
