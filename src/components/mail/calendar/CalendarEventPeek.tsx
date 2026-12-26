"use client";

import * as React from "react";
import { createPortal } from "react-dom";

const PEEK_WIDTH_PX = 360;
const VIEWPORT_MARGIN_PX = 8;
const ARROW_GAP_PX = 12;

type Placement = {
  top: number;
  left: number;
  arrowTop: number;
  side: "left" | "right";
};

function eventAnchor(eventId: string): HTMLElement | null {
  const node = document.querySelector(`[data-calendar-event-id="${CSS.escape(eventId)}"]`);
  return node instanceof HTMLElement ? node : null;
}

function placePeek(anchor: DOMRect, width: number, height: number): Placement {
  const spaceRight = window.innerWidth - anchor.right - VIEWPORT_MARGIN_PX;
  const spaceLeft = anchor.left - VIEWPORT_MARGIN_PX;
  const side: Placement["side"] =
    spaceRight >= width + ARROW_GAP_PX || spaceRight >= spaceLeft ? "right" : "left";
  const unclampedLeft = side === "right" ? anchor.right + ARROW_GAP_PX : anchor.left - ARROW_GAP_PX - width;
  const left = Math.min(
    Math.max(unclampedLeft, VIEWPORT_MARGIN_PX),
    window.innerWidth - width - VIEWPORT_MARGIN_PX,
  );
  const unclampedTop = anchor.top + anchor.height / 2 - height / 2;
  const top = Math.min(
    Math.max(unclampedTop, VIEWPORT_MARGIN_PX),
    window.innerHeight - height - VIEWPORT_MARGIN_PX,
  );
  const arrowTop = Math.min(
    height - 18,
    Math.max(10, anchor.top + anchor.height / 2 - top - 6),
  );
  return { top, left, arrowTop, side };
}

export function CalendarEventPeek({
  eventId,
  onClose,
  children,
}: {
  eventId: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const popupRef = React.useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = React.useState<Placement | null>(null);
  const scrolledFor = React.useRef<string | null>(null);

  const update = React.useCallback(() => {
    const anchor = eventAnchor(eventId);
    const popup = popupRef.current;
    if (!anchor || !popup) return;
    if (scrolledFor.current !== eventId) {
      scrolledFor.current = eventId;
      anchor.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    setPlacement(placePeek(anchor.getBoundingClientRect(), popup.offsetWidth || PEEK_WIDTH_PX, popup.offsetHeight || 320));
  }, [eventId]);

  React.useLayoutEffect(() => {
    update();
    const onScroll = () => update();
    window.addEventListener("resize", onScroll);
    document.addEventListener("scroll", onScroll, true);
    const timer = window.setInterval(update, 300);
    return () => {
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("scroll", onScroll, true);
      window.clearInterval(timer);
    };
  }, [update]);

  React.useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    function onPointerDown(event: PointerEvent) {
      if (event.button !== 0) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-calendar-peek]")) return;
      if (target.closest(`[data-calendar-event-id="${CSS.escape(eventId)}"]`)) return;
      if (target.closest("[role='menu'], [role='menuitem'], [data-slot='dropdown-menu-content'], [role='dialog']")) {
        return;
      }
      onClose();
      if (target.closest("[data-calendar-day]") && !target.closest("[data-calendar-event]")) {
        const stopClick = (click: Event) => {
          click.preventDefault();
          click.stopPropagation();
          document.removeEventListener("click", stopClick, true);
        };
        document.addEventListener("click", stopClick, true);
      }
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [eventId, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={popupRef}
      id="calendar-detail"
      data-calendar-peek
      className="fixed z-40 flex w-[22.5rem] max-h-[min(40rem,calc(100dvh-1rem))] flex-col overflow-visible"
      style={{
        top: placement?.top ?? VIEWPORT_MARGIN_PX,
        left: placement?.left ?? VIEWPORT_MARGIN_PX,
        visibility: placement ? "visible" : "hidden",
      }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute z-10 size-0 border-y-[9px] border-y-transparent"
        style={{
          top: (placement?.arrowTop ?? 24) - 2,
          ...(placement?.side === "left"
            ? { right: -10, borderLeft: "10px solid color-mix(in srgb, var(--shell-text-primary) 35%, var(--border))" }
            : { left: -10, borderRight: "10px solid color-mix(in srgb, var(--shell-text-primary) 35%, var(--border))" }),
        }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute z-10 size-0 border-y-[7px] border-y-transparent"
        style={{
          top: placement?.arrowTop ?? 24,
          ...(placement?.side === "left"
            ? { right: -7, borderLeft: "8px solid var(--color-popover, var(--popover))" }
            : { left: -7, borderRight: "8px solid var(--color-popover, var(--popover))" }),
        }}
      />
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[5px] border border-border bg-popover text-popover-foreground shadow-lg">
        {children}
      </div>
    </div>,
    document.body,
  );
}
