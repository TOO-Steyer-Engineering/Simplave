"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

const MIN_SCALE = 0.5;
const MAX_SCALE = 3;

/**
 * Zwei-Finger-Zoom auf den Inhalt, ohne die ganze Seite zu skalieren.
 * Rein- und Rauszoomen (0,5×–3×). Doppeltipp setzt auf 1× zurück.
 * `transform` statt `zoom`: iOS lässt CSS-zoom oft nicht wieder herunter.
 */
export function PinchZoomPane({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const isMobile = useIsMobile();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const scaleRef = useRef(1);
  const gesture = useRef<{ startDist: number; startScale: number } | null>(null);
  const lastTap = useRef(0);

  useEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  useEffect(() => {
    if (!isMobile) return;
    const el = wrapRef.current;
    if (!el) return;

    const distance = (touches: TouchList) => {
      if (touches.length < 2) return 0;
      const a = touches[0];
      const b = touches[1];
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    };

    const clamp = (value: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));

    const onStart = (event: TouchEvent) => {
      if (event.touches.length === 1) {
        const now = Date.now();
        if (now - lastTap.current < 280 && scaleRef.current !== 1) {
          event.preventDefault();
          scaleRef.current = 1;
          setScale(1);
        }
        lastTap.current = now;
      }
      if (event.touches.length < 2) return;
      gesture.current = {
        startDist: distance(event.touches),
        startScale: scaleRef.current,
      };
    };

    const onMove = (event: TouchEvent) => {
      if (event.touches.length < 2 || !gesture.current) return;
      event.preventDefault();
      const next =
        gesture.current.startScale * (distance(event.touches) / Math.max(gesture.current.startDist, 1));
      const clamped = clamp(next);
      scaleRef.current = clamped;
      setScale(clamped);
    };

    const onEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) gesture.current = null;
    };

    el.addEventListener("touchstart", onStart, { passive: false, capture: true });
    el.addEventListener("touchmove", onMove, { passive: false, capture: true });
    el.addEventListener("touchend", onEnd, { capture: true });
    el.addEventListener("touchcancel", onEnd, { capture: true });
    return () => {
      el.removeEventListener("touchstart", onStart, { capture: true });
      el.removeEventListener("touchmove", onMove, { capture: true });
      el.removeEventListener("touchend", onEnd, { capture: true });
      el.removeEventListener("touchcancel", onEnd, { capture: true });
    };
  }, [isMobile]);

  if (!isMobile) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      ref={wrapRef}
      data-pinch-zoom-pane=""
      data-pinch-scale={scale.toFixed(2)}
      className={cn(
        "min-h-0 min-w-0 overflow-auto overscroll-contain [touch-action:pan-x_pan-y]",
        className,
      )}
    >
      <div
        style={{
          width: `${scale * 100}%`,
        }}
      >
        <div
          className="min-h-full origin-top-left"
          style={{
            width: `${100 / scale}%`,
            transform: `scale(${scale})`,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
