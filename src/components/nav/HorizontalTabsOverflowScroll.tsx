"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "@/components/icons/duotone";

/**
 * Scroll-Slot für ContextTabs: horizontal ohne sichtbare Leiste
 * (globale `*`-Scrollbar in globals.css schlägt Tailwind-Utilities).
 */
export const CONTEXT_TABS_SCROLL_SLOT = "context-tabs-scroll";

const ARROW_CLASS = cn(
  "flex size-7 shrink-0 items-center justify-center",
  "rounded-none border-0 bg-transparent text-foreground shadow-none",
  "hover:text-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
  "disabled:pointer-events-none",
);

type Props = {
  children: ReactNode;
  className?: string;
  /** Beibehalten für Aufrufer; Breite kommt immer vom Parent. */
  fullWidth?: boolean;
};

/**
 * Horizontaler Tab-Scroll. Pfeile nur bei Overflow gegen die volle Track-Breite
 * (nicht gegen den Scroller mit Pfeilen — sonst bleiben Pfeile kleben).
 * Scroller ohne `w-full`, sonst überlappen die Pfeile die Tabs im Flex.
 */
export function HorizontalTabsOverflowScroll({
  children,
  className,
}: Props) {
  const t = useT();
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [hasOverflow, setHasOverflow] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateOverflow = useCallback(() => {
    const root = rootRef.current;
    const scroller = scrollerRef.current;
    if (!root || !scroller) return;
    // Inhalt gegen volle Track-Breite messen — Pfeil-Buttons dürfen die
    // Entscheidung nicht selbst erzeugen (Henne-Ei).
    const contentWidth = scroller.scrollWidth;
    const trackWidth = root.clientWidth;
    const overflowing = contentWidth > trackWidth + 1;
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    setHasOverflow(overflowing);
    setCanScrollLeft(overflowing && scroller.scrollLeft > 1);
    setCanScrollRight(overflowing && maxScroll - scroller.scrollLeft > 1);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const scroller = scrollerRef.current;
    if (!root || !scroller) return;
    updateOverflow();
    const observers: ResizeObserver[] = [];
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => updateOverflow());
      ro.observe(root);
      ro.observe(scroller);
      if (scroller.firstElementChild) ro.observe(scroller.firstElementChild);
      observers.push(ro);
    }
    scroller.addEventListener("scroll", updateOverflow, { passive: true });
    window.addEventListener("resize", updateOverflow);
    return () => {
      for (const ro of observers) ro.disconnect();
      scroller.removeEventListener("scroll", updateOverflow);
      window.removeEventListener("resize", updateOverflow);
    };
  }, [updateOverflow, children]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    function onWheel(event: WheelEvent) {
      if (!el) return;
      if (el.scrollWidth <= el.clientWidth + 1) return;
      const dominantY = Math.abs(event.deltaY) > Math.abs(event.deltaX);
      if (!dominantY && event.deltaX === 0) return;
      const delta = dominantY ? event.deltaY : event.deltaX;
      if (delta === 0) return;
      event.preventDefault();
      el.scrollBy({ left: delta, behavior: "auto" });
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [children]);

  function scrollByDirection(direction: "left" | "right") {
    const el = scrollerRef.current;
    if (!el) return;
    const delta = Math.min(Math.max(el.clientWidth * 0.55, 96), 220);
    el.scrollBy({
      left: direction === "left" ? -delta : delta,
      behavior: "smooth",
    });
  }

  return (
    <div
      ref={rootRef}
      className={cn("flex min-w-0 w-full flex-nowrap items-center", className)}
    >
      {hasOverflow ? (
        <button
          type="button"
          aria-label={t("common.scrollLeft")}
          disabled={!canScrollLeft}
          onClick={() => scrollByDirection("left")}
          className={ARROW_CLASS}
        >
          <ChevronLeft className="size-4" aria-hidden />
        </button>
      ) : null}
      <div
        ref={scrollerRef}
        data-slot={CONTEXT_TABS_SCROLL_SLOT}
        className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain"
      >
        {children}
      </div>
      {hasOverflow ? (
        <button
          type="button"
          aria-label={t("common.scrollRight")}
          disabled={!canScrollRight}
          onClick={() => scrollByDirection("right")}
          className={ARROW_CLASS}
        >
          <ChevronRight className="size-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
