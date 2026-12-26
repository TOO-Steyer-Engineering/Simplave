"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  breakdownPopupTransformClass,
  computeBreakdownPopupAvailableHeight,
  computeBreakdownPopupPosition,
  FINANCE_BREAKDOWN_CLOSE_DELAY_MS,
  FINANCE_BREAKDOWN_OPEN_DELAY_MS,
  type BreakdownPopupPosition,
} from "@/lib/finance/finance-row-breakdown-hover-position";

const MIN_CLAMP_HEIGHT_PX = 120;

export function useFinanceRowBreakdownHover() {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<BreakdownPopupPosition>({
    left: 0,
    top: 0,
    transformClass: "below",
  });
  const [popupMaxHeight, setPopupMaxHeight] = useState<number | null>(null);
  const rowRef = useRef<HTMLElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearOpenTimer = useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const fitPopupToViewport = useCallback(() => {
    const row = rowRef.current;
    const popup = popupRef.current;
    if (!row) return;

    const rowRect = row.getBoundingClientRect();
    const nextPosition = computeBreakdownPopupPosition(rowRect);
    setPosition(nextPosition);

    if (!popup) {
      setPopupMaxHeight(null);
      return;
    }

    const previousMaxHeight = popup.style.maxHeight;
    popup.style.maxHeight = "none";
    popup.style.overflowY = "visible";
    const naturalHeight = popup.scrollHeight;
    popup.style.maxHeight = previousMaxHeight;
    popup.style.overflowY = "";

    const available = computeBreakdownPopupAvailableHeight(rowRect, nextPosition.transformClass);
    if (naturalHeight > available) {
      setPopupMaxHeight(Math.max(MIN_CLAMP_HEIGHT_PX, Math.floor(available)));
    } else {
      setPopupMaxHeight(null);
    }
  }, []);

  const scheduleOpen = useCallback(() => {
    clearCloseTimer();
    if (open) return;
    clearOpenTimer();
    openTimerRef.current = setTimeout(() => {
      const rowRect = rowRef.current?.getBoundingClientRect();
      if (rowRect) {
        setPosition(computeBreakdownPopupPosition(rowRect));
      }
      setPopupMaxHeight(null);
      setOpen(true);
    }, FINANCE_BREAKDOWN_OPEN_DELAY_MS);
  }, [clearCloseTimer, clearOpenTimer, open]);

  const scheduleClose = useCallback(() => {
    clearOpenTimer();
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => setOpen(false), FINANCE_BREAKDOWN_CLOSE_DELAY_MS);
  }, [clearCloseTimer, clearOpenTimer]);

  const cancelClose = useCallback(() => {
    clearCloseTimer();
  }, [clearCloseTimer]);

  const closeNow = useCallback(() => {
    clearOpenTimer();
    clearCloseTimer();
    setPopupMaxHeight(null);
    setOpen(false);
  }, [clearCloseTimer, clearOpenTimer]);

  const isMovingToPopup = useCallback((relatedTarget: EventTarget | null) => {
    if (!(relatedTarget instanceof Node)) return false;
    return popupRef.current?.contains(relatedTarget) ?? false;
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setPopupMaxHeight(null);
      return;
    }
    fitPopupToViewport();
  }, [fitPopupToViewport, open]);

  useEffect(() => {
    if (!open) return;
    const onScrollOrResize = () => fitPopupToViewport();
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [fitPopupToViewport, open]);

  useEffect(
    () => () => {
      clearOpenTimer();
      clearCloseTimer();
    },
    [clearCloseTimer, clearOpenTimer],
  );

  const bindRowHover = useCallback(
    (existing?: {
      onPointerEnter?: (e: ReactPointerEvent) => void;
      onPointerMove?: (e: ReactPointerEvent) => void;
      onPointerLeave?: (e: ReactPointerEvent) => void;
    }) => ({
      ref: (node: HTMLElement | null) => {
        rowRef.current = node;
      },
      onPointerEnter: (e: ReactPointerEvent) => {
        existing?.onPointerEnter?.(e);
        scheduleOpen();
      },
      onPointerMove: (e: ReactPointerEvent) => {
        existing?.onPointerMove?.(e);
        if (!open) scheduleOpen();
      },
      onPointerLeave: (e: ReactPointerEvent) => {
        existing?.onPointerLeave?.(e);
        if (isMovingToPopup(e.relatedTarget)) return;
        scheduleClose();
      },
    }),
    [isMovingToPopup, open, scheduleClose, scheduleOpen],
  );

  const bindPopupHover = useCallback(
    () => ({
      ref: popupRef,
      onPointerEnter: cancelClose,
      onPointerLeave: (e: ReactPointerEvent) => {
        if (rowRef.current?.contains(e.relatedTarget as Node)) return;
        scheduleClose();
      },
    }),
    [cancelClose, scheduleClose],
  );

  const popupStyle: CSSProperties = {
    left: position.left,
    top: position.top,
    ...(popupMaxHeight != null
      ? { maxHeight: popupMaxHeight, overflowY: "auto", overscrollBehavior: "contain" }
      : {}),
  };

  return {
    open,
    position,
    popupStyle,
    popupMaxHeight,
    popupTransformClass: breakdownPopupTransformClass(position.transformClass),
    bindRowHover,
    bindPopupHover,
    closeNow,
  };
}
