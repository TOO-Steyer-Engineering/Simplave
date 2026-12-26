"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import {
  measureActiveTabIndicator,
  type TabIndicatorBox,
  tabIndicatorEqual,
} from "@/lib/ui/tab-indicator";

/**
 * Gleitende Aktiv-Pille wie im Einrichtungsassistenten.
 * `activeKey` neu messen, wenn sich der aktive Tab ändert.
 */
export function useSlidingTabIndicator(activeKey: string) {
  const containerRef = useRef<HTMLElement | null>(null);
  const [indicator, setIndicator] = useState<TabIndicatorBox | null>(null);
  const indicatorRef = useRef<TabIndicatorBox | null>(null);

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const active = container.querySelector<HTMLElement>("[aria-current]");
    const next = measureActiveTabIndicator(container, active);
    if (!next) return;
    if (indicatorRef.current && tabIndicatorEqual(indicatorRef.current, next)) {
      return;
    }
    indicatorRef.current = next;
    setIndicator(next);
  }, [activeKey]);

  useLayoutEffect(() => {
    let rafId = 0;
    const schedule = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        measure();
      });
    };

    measure();
    const container = containerRef.current;
    if (!container) return;

    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    observer?.observe(container);
    window.addEventListener("resize", schedule);
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [measure]);

  return { containerRef, indicator };
}
