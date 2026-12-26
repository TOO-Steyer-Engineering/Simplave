"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";
import {
  clampOfficeZoom,
  isOfficePinchWheel,
  officeZoomFromPinch,
  officeZoomFromWheelDelta,
} from "@/lib/office/zoom";

export function useOfficeZoomGestures(
  elementRef: RefObject<HTMLElement | null>,
  scale: number,
  onScale: (next: number) => void,
) {
  const scaleRef = useRef(scale);
  const onScaleRef = useRef(onScale);
  scaleRef.current = scale;
  onScaleRef.current = onScale;

  useEffect(() => {
    const el = elementRef.current;
    if (!el) return;

    let pinch: { startDist: number; startScale: number } | null = null;
    let lastTap = 0;

    const apply = (next: number) => {
      const clamped = clampOfficeZoom(next);
      if (clamped === scaleRef.current) return;
      scaleRef.current = clamped;
      onScaleRef.current(clamped);
    };

    const distance = (touches: TouchList) => {
      if (touches.length < 2) return 0;
      return Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY,
      );
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 1) {
        const now = Date.now();
        if (now - lastTap < 280 && scaleRef.current !== 1) {
          event.preventDefault();
          apply(1);
        }
        lastTap = now;
      }
      if (event.touches.length < 2) return;
      pinch = {
        startDist: distance(event.touches),
        startScale: scaleRef.current,
      };
    };

    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length < 2 || !pinch) return;
      event.preventDefault();
      apply(officeZoomFromPinch(pinch.startScale, pinch.startDist, distance(event.touches)));
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) pinch = null;
    };

    const onWheel = (event: WheelEvent) => {
      if (!isOfficePinchWheel(event)) return;
      event.preventDefault();
      apply(officeZoomFromWheelDelta(scaleRef.current, event.deltaY));
    };

    el.addEventListener("wheel", onWheel, { passive: false, capture: true });
    el.addEventListener("touchstart", onTouchStart, { passive: false, capture: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false, capture: true });
    el.addEventListener("touchend", onTouchEnd, { capture: true });
    el.addEventListener("touchcancel", onTouchEnd, { capture: true });
    return () => {
      el.removeEventListener("wheel", onWheel, { capture: true });
      el.removeEventListener("touchstart", onTouchStart, { capture: true });
      el.removeEventListener("touchmove", onTouchMove, { capture: true });
      el.removeEventListener("touchend", onTouchEnd, { capture: true });
      el.removeEventListener("touchcancel", onTouchEnd, { capture: true });
    };
  }, [elementRef]);
}

export function OfficeZoomGestureLayer({
  scale,
  onScale,
  className,
  children,
}: {
  scale: number;
  onScale: (next: number) => void;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useOfficeZoomGestures(ref, scale, onScale);
  return (
    <div
      ref={ref}
      data-office-zoom-gestures=""
      className={cn("min-h-0 min-w-0 [touch-action:pan-x_pan-y]", className)}
    >
      {children}
    </div>
  );
}
