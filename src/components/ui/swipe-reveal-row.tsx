"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const MAX_DX = 104;
const SNAP_DX = 46;
const OPEN_DX = 96;

export function SwipeRevealRow({
  left,
  right,
  children,
  className,
}: {
  left?: React.ReactNode;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const hasReveal = Boolean(left || right);
  const [dx, setDx] = React.useState(0);
  const [open, setOpen] = React.useState<"left" | "right" | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const draggingRef = React.useRef(false);
  const dxRef = React.useRef(0);
  const startXRef = React.useRef(0);

  const shown = dragging ? dx : open === "left" ? -OPEN_DX : open === "right" ? OPEN_DX : 0;

  if (!hasReveal) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div data-swipe-reveal="" className={cn("relative overflow-hidden", className)}>
      {left ? (
        <div
          aria-hidden={shown <= 0}
          className="absolute inset-y-0 left-0 flex w-24 items-stretch bg-[var(--tone-ok)] text-[var(--fg-on-accent)]"
        >
          {left}
        </div>
      ) : null}
      {right ? (
        <div
          aria-hidden={shown >= 0}
          className="absolute inset-y-0 right-0 flex w-24 items-stretch bg-[var(--tone-bad)] text-[var(--fg-on-accent)]"
        >
          {right}
        </div>
      ) : null}
      <div
        className="relative z-10 bg-transparent will-change-transform"
        style={{ transform: `translateX(${shown}px)` }}
        onPointerDown={(event) => {
          startXRef.current = event.clientX;
          dxRef.current = 0;
          draggingRef.current = true;
          setDragging(true);
          setDx(0);
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            /* ignore */
          }
        }}
        onPointerMove={(event) => {
          if (!draggingRef.current) return;
          const next = Math.max(MAX_DX * -1, Math.min(MAX_DX, event.clientX - startXRef.current));
          dxRef.current = next;
          setDx(next);
        }}
        onPointerUp={() => {
          if (!draggingRef.current) return;
          draggingRef.current = false;
          const finalDx = dxRef.current;
          const nextOpen = finalDx < -SNAP_DX ? "left" : finalDx > SNAP_DX ? "right" : null;
          setOpen(nextOpen);
          setDragging(false);
          setDx(0);
          dxRef.current = 0;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
          setDragging(false);
          setDx(0);
          dxRef.current = 0;
        }}
      >
        {children}
      </div>
    </div>
  );
}
