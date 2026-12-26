"use client";

import * as React from "react";

import {
  clampPanelSizeAtPosition,
  type AiChatPanelSize,
  type AiChatShellBounds,
} from "@/lib/ai/use-ai-chat-shell-bounds";

export type ResizeEdge = "se" | "s" | "e";

type UseResizablePanelOptions = {
  enabled: boolean;
  bounds: AiChatShellBounds;
  size: AiChatPanelSize;
  position: { x: number; y: number };
  onSizeChange: (size: AiChatPanelSize) => void;
  margin?: number;
  minSize?: AiChatPanelSize;
};

export function useResizablePanel({
  enabled,
  bounds,
  size,
  position,
  onSizeChange,
  margin = 16,
  minSize,
}: UseResizablePanelOptions) {
  const [isResizing, setIsResizing] = React.useState(false);
  const resizeRef = React.useRef<{
    pointerId: number;
    edge: ResizeEdge;
    startX: number;
    startY: number;
    originW: number;
    originH: number;
    originX: number;
    originY: number;
  } | null>(null);

  const applyResize = React.useCallback(
    (edge: ResizeEdge, clientX: number, clientY: number) => {
      const drag = resizeRef.current;
      if (!drag) return;

      const dx = clientX - drag.startX;
      const dy = clientY - drag.startY;

      let nextW = drag.originW;
      let nextH = drag.originH;

      if (edge === "e" || edge === "se") {
        nextW = drag.originW + dx;
      }
      if (edge === "s" || edge === "se") {
        nextH = drag.originH + dy;
      }

      const clamped = clampPanelSizeAtPosition(
        nextW,
        nextH,
        position.x,
        position.y,
        bounds,
        margin,
        minSize,
      );
      onSizeChange(clamped);
    },
    [bounds, margin, minSize, onSizeChange, position.x, position.y],
  );

  const startResize = React.useCallback(
    (edge: ResizeEdge) => (event: React.PointerEvent<HTMLElement>) => {
      if (!enabled || event.button !== 0) return;

      event.preventDefault();
      event.stopPropagation();
      setIsResizing(true);
      resizeRef.current = {
        pointerId: event.pointerId,
        edge,
        startX: event.clientX,
        startY: event.clientY,
        originW: size.width,
        originH: size.height,
        originX: position.x,
        originY: position.y,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [enabled, position.x, position.y, size.height, size.width],
  );

  const onResizePointerMove = React.useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      const drag = resizeRef.current;
      if (!drag || drag.pointerId !== event.pointerId || !enabled) return;
      applyResize(drag.edge, event.clientX, event.clientY);
    },
    [applyResize, enabled],
  );

  const finishResize = React.useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      const drag = resizeRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;

      resizeRef.current = null;
      setIsResizing(false);
      event.currentTarget.releasePointerCapture(event.pointerId);
      onSizeChange(size);
    },
    [onSizeChange, size],
  );

  return {
    isResizing,
    onSouthEastPointerDown: startResize("se"),
    onSouthPointerDown: startResize("s"),
    onEastPointerDown: startResize("e"),
    onResizePointerMove,
    onResizePointerUp: finishResize,
    onResizePointerCancel: finishResize,
  };
}
