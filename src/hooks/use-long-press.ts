"use client";

import * as React from "react";

type LongPressOptions = {
  delayMs?: number;
  disabled?: boolean;
  onClick?: (event: React.MouseEvent) => void;
};

export function useLongPress(
  onLongPress: () => void,
  { delayMs = 500, disabled = false, onClick }: LongPressOptions = {},
) {
  const timerRef = React.useRef<number | null>(null);
  const didLongPressRef = React.useRef(false);

  const clearTimer = React.useCallback(() => {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  React.useEffect(() => clearTimer, [clearTimer]);

  return React.useMemo(
    () => ({
      onPointerDown: (event: React.PointerEvent) => {
        if (disabled || event.button !== 0) return;
        didLongPressRef.current = false;
        clearTimer();
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          didLongPressRef.current = true;
          onLongPress();
        }, delayMs);
      },
      onPointerUp: clearTimer,
      onPointerLeave: clearTimer,
      onPointerCancel: clearTimer,
      onContextMenu: (event: React.MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
      },
      onClick: (event: React.MouseEvent) => {
        if (didLongPressRef.current) {
          event.preventDefault();
          event.stopPropagation();
          didLongPressRef.current = false;
          return;
        }
        onClick?.(event);
      },
      onDragStart: (event: React.DragEvent) => {
        event.preventDefault();
      },
    }),
    [clearTimer, delayMs, disabled, onClick, onLongPress],
  );
}
