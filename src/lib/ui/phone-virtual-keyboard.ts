"use client";

import { useEffect, useState } from "react";
import { useIsMobile } from "@/hooks/use-mobile";

/** Unterhalb dieser Differenz gilt die virtuelle Tastatur als offen. */
export const PHONE_VIRTUAL_KEYBOARD_THRESHOLD_PX = 80;

const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "checkbox",
  "radio",
  "file",
  "hidden",
  "reset",
  "submit",
  "range",
  "color",
  "image",
]);

export function isPhoneTextEntryElement(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  if (el instanceof HTMLInputElement) return !NON_TEXT_INPUT_TYPES.has(el.type);
  return false;
}

export function phoneTextEntryAllowsKeyboard(el: EventTarget | null): boolean {
  if (!isPhoneTextEntryElement(el)) return false;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    if (el.readOnly) return false;
    if (el.inputMode === "none") return false;
  }
  return true;
}

export function isPhoneVirtualKeyboardOpen(input: {
  baselineHeight: number;
  visualHeight: number;
  textEntryAllowsKeyboard: boolean;
}): boolean {
  if (input.baselineHeight - input.visualHeight >= PHONE_VIRTUAL_KEYBOARD_THRESHOLD_PX) {
    return true;
  }
  return input.textEntryAllowsKeyboard;
}

export function measurePhoneKeyboardBottomInsetPx(input: {
  innerHeight: number;
  visualHeight: number;
  visualOffsetTop: number;
}): number {
  return Math.max(0, Math.round(input.innerHeight - input.visualHeight - input.visualOffsetTop));
}

/**
 * Phone: Überhang der virtuellen Tastatur von unten, in CSS-Pixeln.
 * Transformiert den Composer, ohne Flex-Layout/Nachrichtenzeile zu stauchen.
 */
export function usePhoneKeyboardBottomInset(): number {
  const isMobile = useIsMobile();
  const [inset, setInset] = useState(0);

  useEffect(() => {
    if (!isMobile) {
      setInset(0);
      return;
    }

    let baseline = window.innerHeight;

    const sync = () => {
      const visual = window.visualViewport;
      const visualHeight = visual?.height ?? window.innerHeight;
      if (!isPhoneTextEntryElement(document.activeElement)) {
        baseline = Math.max(baseline, window.innerHeight, visualHeight);
      }
      setInset(
        measurePhoneKeyboardBottomInsetPx({
          innerHeight: baseline,
          visualHeight,
          visualOffsetTop: visual?.offsetTop ?? 0,
        }),
      );
    };

    sync();
    window.addEventListener("resize", sync);
    window.visualViewport?.addEventListener("resize", sync);
    window.visualViewport?.addEventListener("scroll", sync);
    return () => {
      window.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("scroll", sync);
    };
  }, [isMobile]);

  return isMobile ? inset : 0;
}

/**
 * Phone: virtuelle Tastatur sichtbar (Viewport geschrumpft oder Eingabefeld
 * ohne inputMode=none / readOnly fokussiert). iOS ändert oft dvh mit der
 * Tastatur — dann ist nur der Fokus das Signal.
 */
export function usePhoneVirtualKeyboardOpen(): boolean {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isMobile) {
      setOpen(false);
      return;
    }

    let baseline = window.visualViewport?.height ?? window.innerHeight;
    let focusOutTimer = 0;
    let focusInTimer = 0;

    const sync = () => {
      const visual = window.visualViewport?.height ?? window.innerHeight;
      const active = document.activeElement;
      if (!isPhoneTextEntryElement(active)) {
        baseline = Math.max(baseline, visual);
      }
      setOpen(
        isPhoneVirtualKeyboardOpen({
          baselineHeight: baseline,
          visualHeight: visual,
          textEntryAllowsKeyboard: phoneTextEntryAllowsKeyboard(active),
        }),
      );
    };

    const onFocusIn = () => {
      window.clearTimeout(focusInTimer);
      sync();
      // Nach dem Tipp setzt Chat/Suche erst im nächsten Render inputMode/readOnly.
      focusInTimer = window.setTimeout(sync, 50);
    };

    const onFocusOut = () => {
      window.clearTimeout(focusOutTimer);
      focusOutTimer = window.setTimeout(sync, 0);
    };

    sync();
    window.addEventListener("focusin", onFocusIn);
    window.addEventListener("focusout", onFocusOut);
    window.addEventListener("resize", sync);
    window.visualViewport?.addEventListener("resize", sync);
    window.visualViewport?.addEventListener("scroll", sync);
    return () => {
      window.clearTimeout(focusOutTimer);
      window.clearTimeout(focusInTimer);
      window.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("scroll", sync);
    };
  }, [isMobile]);

  return isMobile && open;
}
