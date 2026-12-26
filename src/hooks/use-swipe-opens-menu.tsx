"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import {
  SWIPE_OPENS_MENU_ATTR,
  SWIPE_OPENS_MENU_CLASS,
  SWIPE_OPENS_MENU_STYLE,
  type SwipeOpensMenuSide,
  swipeFollowTranslateX,
  swipeMenuAnchorX,
  swipeOpensMenuSide,
} from "@/lib/ui/swipe-opens-context-menu";

type MouseHandler = (event: React.MouseEvent) => void;

export function bindSwipeOpensMenuAppearance(
  render: React.ReactElement<Record<string, unknown>>,
  enabled: boolean,
  openedRef: React.RefObject<boolean>,
): React.ReactElement<Record<string, unknown>> {
  if (!enabled) return render;

  const prev = render.props;
  const prevStyle = (prev.style ?? {}) as React.CSSProperties;

  return React.cloneElement(render, {
    [SWIPE_OPENS_MENU_ATTR]: "true",
    className: cn(typeof prev.className === "string" ? prev.className : undefined, SWIPE_OPENS_MENU_CLASS),
    style: { ...prevStyle, ...SWIPE_OPENS_MENU_STYLE },
    onClick: (event: React.MouseEvent) => {
      if (openedRef.current) {
        event.preventDefault();
        event.stopPropagation();
        openedRef.current = false;
        return;
      }
      (prev.onClick as MouseHandler | undefined)?.(event);
    },
  });
}

const SNAP_BACK_TRANSITION = "transform 320ms cubic-bezier(0.32, 0.72, 0, 1)";

export function SwipeOpensMenuHost({
  enabled,
  openedRef,
  onSwipeOpen,
  children,
}: {
  enabled: boolean;
  openedRef: React.RefObject<boolean>;
  onSwipeOpen: (
    clientX: number,
    clientY: number,
    trigger: HTMLElement,
    menuSide: SwipeOpensMenuSide,
  ) => void;
  children: React.ReactNode;
}) {
  const startRef = React.useRef<{ x: number; y: number } | null>(null);
  const rawDxRef = React.useRef(0);
  const [dx, setDx] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);

  const shown = swipeFollowTranslateX(dx);

  const snapBack = React.useCallback(() => {
    startRef.current = null;
    rawDxRef.current = 0;
    setDragging(false);
    requestAnimationFrame(() => setDx(0));
  }, []);

  const resetSwipe = React.useCallback(() => {
    startRef.current = null;
    rawDxRef.current = 0;
    setDragging(false);
    setDx(0);
  }, []);

  if (!enabled) return children;

  return (
    <div
      data-swipe-opens-menu-host=""
      className="relative block min-w-0 w-full overflow-hidden"
      onPointerDown={(event) => {
        // Mausklick öffnet die Zeile. Pointer-Capture würde den Click am Button verschlucken.
        if (event.pointerType === "mouse") return;
        startRef.current = { x: event.clientX, y: event.clientY };
        rawDxRef.current = 0;
        openedRef.current = false;
        setDragging(false);
        setDx(0);
        window.getSelection()?.removeAllRanges();
      }}
      onPointerMove={(event) => {
        const start = startRef.current;
        if (!start) return;
        const nextDx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dy) > Math.abs(nextDx) && Math.abs(dy) > 10) {
          snapBack();
          return;
        }
        if (Math.abs(nextDx) < 8) return;
        if (!dragging) {
          setDragging(true);
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            /* ignore */
          }
        }
        rawDxRef.current = nextDx;
        setDx(nextDx);
      }}
      onPointerUp={(event) => {
        const start = startRef.current;
        const rawDx = rawDxRef.current;
        const dy = start ? event.clientY - start.y : 0;
        snapBack();
        if (!start) return;
        const menuSide = swipeOpensMenuSide(rawDx, dy);
        if (!menuSide) return;
        openedRef.current = true;
        const trigger =
          event.currentTarget.querySelector<HTMLElement>("[data-slot=context-menu-trigger]") ??
          event.currentTarget;
        const rect = trigger.getBoundingClientRect();
        window.getSelection()?.removeAllRanges();
        onSwipeOpen(
          swipeMenuAnchorX(rect, menuSide),
          rect.top + Math.max(rect.height, 1) / 2,
          trigger,
          menuSide,
        );
      }}
      onPointerCancel={resetSwipe}
    >
      <div
        data-swipe-surface=""
        className="relative will-change-transform motion-reduce:transition-none"
        style={{
          transform: `translateX(${shown}px)`,
          transition: dragging ? "none" : SNAP_BACK_TRANSITION,
        }}
      >
        {children}
      </div>
    </div>
  );
}
