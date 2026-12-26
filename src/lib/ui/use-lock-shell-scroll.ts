"use client";

import { useEffect, type RefObject } from "react";

/**
 * Sperrt den äußeren Shell-Scroller, damit nur die Seite selbst scrollt
 * (Mail-Liste, Dashboard, Browse-Karten). Sonst rubber-bandt iOS am Rand
 * und in der Liste gleichzeitig.
 */
export function useLockShellScroll(
  enabled: boolean,
  nodeRef: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!enabled) return;
    const node = nodeRef.current;
    if (!node) return;
    const scrollParent = node.closest("[data-shell-content-scroll]");
    if (!(scrollParent instanceof HTMLElement)) return;
    scrollParent.setAttribute("data-browse-lock-scroll", "true");
    return () => scrollParent.removeAttribute("data-browse-lock-scroll");
  }, [enabled, nodeRef]);
}
