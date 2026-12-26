"use client";

import * as React from "react";

import {
  clampPanelPosition,
  defaultCompactPosition,
  type AiChatShellBounds,
} from "@/lib/ai/use-ai-chat-shell-bounds";

type UseDraggablePanelOptions = {
  enabled: boolean;
  bounds: AiChatShellBounds;
  panelWidth: number;
  panelHeight: number;
  savedPosition: { x: number; y: number } | null;
  onPositionChange: (position: { x: number; y: number }) => void;
  isMobile?: boolean;
};

export function useDraggablePanel({
  enabled,
  bounds,
  panelWidth,
  panelHeight,
  savedPosition,
  onPositionChange,
  isMobile = false,
}: UseDraggablePanelOptions) {
  const [position, setPosition] = React.useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const dragRef = React.useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  React.useLayoutEffect(() => {
    if (!enabled || panelWidth <= 0 || panelHeight <= 0) return;
    const fallback = defaultCompactPosition(panelWidth, panelHeight, bounds, isMobile);
    const next = savedPosition
      ? clampPanelPosition(savedPosition.x, savedPosition.y, panelWidth, panelHeight, bounds)
      : fallback;
    setPosition((prev) =>
      prev && prev.x === next.x && prev.y === next.y ? prev : next,
    );
  }, [
    enabled,
    bounds.left,
    bounds.top,
    bounds.right,
    bounds.bottom,
    bounds.width,
    bounds.height,
    panelWidth,
    panelHeight,
    savedPosition?.x,
    savedPosition?.y,
    isMobile,
  ]);

  const onDragHandlePointerDown = React.useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (!enabled || !position) return;
      if (event.button !== 0) return;
      const target = event.target as HTMLElement;
      if (target.closest("button, select, a, input, textarea, [data-no-drag]")) return;

      event.preventDefault();
      setIsDragging(true);
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: position.x,
        originY: position.y,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [enabled, position],
  );

  const onDragHandlePointerMove = React.useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId || !enabled) return;

      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      const next = clampPanelPosition(
        drag.originX + dx,
        drag.originY + dy,
        panelWidth,
        panelHeight,
        bounds,
      );
      setPosition(next);
    },
    [enabled, bounds, panelWidth, panelHeight],
  );

  const finishDrag = React.useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;

      dragRef.current = null;
      setIsDragging(false);
      event.currentTarget.releasePointerCapture(event.pointerId);
      if (position) onPositionChange(position);
    },
    [onPositionChange, position],
  );

  return {
    position,
    isDragging,
    onDragHandlePointerDown,
    onDragHandlePointerMove,
    onDragHandlePointerUp: finishDrag,
    onDragHandlePointerCancel: finishDrag,
  };
}
