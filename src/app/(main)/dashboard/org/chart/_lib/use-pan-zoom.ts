"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ORG_CHART_MAX_SCALE,
  clampOrgChartScale,
  computeOrgChartPlacement,
  type OrgChartTransform,
} from "./org-chart-viewport";

/**
 * Pan/Zoom für den Organigramm-Viewport: Wheel-Zoom auf den Cursor,
 * Drag-Pan mit Pointer-Events (Links/Buttons im Baum bleiben klickbar),
 * plus zoomIn/zoomOut/fit für die Toolbar.
 *
 * Startansicht ist 1:1 (`centerNative`), damit Kartentitel dieselbe `text-sm`-Größe
 * haben wie die Projekt-Tab-Leiste. Einpassen bleibt eine bewusste Toolbar-Aktion.
 */
export function usePanZoom(options?: { fillViewport?: boolean }) {
  const fillViewport = options?.fillViewport ?? false;
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState<OrgChartTransform>({ x: 0, y: 0, scale: 1 });
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const userInteractedRef = useRef(false);

  const padding = fillViewport ? 12 : 24;
  const maxFitScale = fillViewport ? ORG_CHART_MAX_SCALE : 1;

  const applyPlacement = useCallback(
    (mode: "native" | "fit") => {
      const viewport = viewportRef.current;
      const content = contentRef.current;
      if (!viewport || !content) return;
      const next = computeOrgChartPlacement({
        viewportWidth: viewport.clientWidth,
        viewportHeight: viewport.clientHeight,
        contentWidth: content.scrollWidth,
        contentHeight: content.scrollHeight,
        padding,
        mode,
        maxFitScale,
      });
      if (!next) return;
      setTransform(next);
    },
    [maxFitScale, padding],
  );

  const zoomAt = useCallback((factor: number, clientX?: number, clientY?: number) => {
    const viewport = viewportRef.current;
    userInteractedRef.current = true;
    setTransform((prev) => {
      const scale = clampOrgChartScale(prev.scale * factor);
      if (scale === prev.scale) return prev;
      if (!viewport || clientX == null || clientY == null) {
        return { ...prev, scale };
      }
      const rect = viewport.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const ratio = scale / prev.scale;
      return {
        scale,
        x: px - (px - prev.x) * ratio,
        y: py - (py - prev.y) * ratio,
      };
    });
  }, []);

  const fit = useCallback(() => {
    userInteractedRef.current = true;
    applyPlacement("fit");
  }, [applyPlacement]);

  const centerNative = useCallback(() => {
    userInteractedRef.current = false;
    applyPlacement("native");
  }, [applyPlacement]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * 0.0015);
      zoomAt(factor, event.clientX, event.clientY);
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const observer = new ResizeObserver(() => {
      if (userInteractedRef.current) return;
      applyPlacement("native");
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [applyPlacement]);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement;
      if (target.closest("a, button, select, input, textarea, [role='button']")) return;
      const viewport = viewportRef.current;
      if (!viewport) return;
      viewport.setPointerCapture(event.pointerId);
      userInteractedRef.current = true;
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: transform.x,
        originY: transform.y,
      };
    },
    [transform.x, transform.y],
  );

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setTransform((prev) => ({
      ...prev,
      x: drag.originX + (event.clientX - drag.startX),
      y: drag.originY + (event.clientY - drag.startY),
    }));
  }, []);

  const onPointerUp = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    viewportRef.current?.releasePointerCapture(event.pointerId);
  }, []);

  return {
    viewportRef,
    contentRef,
    transform,
    zoomIn: () => zoomAt(1.2),
    zoomOut: () => zoomAt(1 / 1.2),
    fit,
    centerNative,
    viewportHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
    },
  };
}
