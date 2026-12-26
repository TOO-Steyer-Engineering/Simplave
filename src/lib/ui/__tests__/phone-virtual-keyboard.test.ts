/** @vitest-environment jsdom */

import { describe, expect, it } from "vitest";
import {
  isPhoneTextEntryElement,
  isPhoneVirtualKeyboardOpen,
  measurePhoneKeyboardBottomInsetPx,
  phoneTextEntryAllowsKeyboard,
  PHONE_VIRTUAL_KEYBOARD_THRESHOLD_PX,
} from "@/lib/ui/phone-virtual-keyboard";

describe("phone-virtual-keyboard", () => {
  it("erkennt Textfelder, aber keine Checkboxen", () => {
    const text = document.createElement("input");
    text.type = "text";
    const box = document.createElement("input");
    box.type = "checkbox";
    const area = document.createElement("textarea");
    expect(isPhoneTextEntryElement(text)).toBe(true);
    expect(isPhoneTextEntryElement(box)).toBe(false);
    expect(isPhoneTextEntryElement(area)).toBe(true);
  });

  it("lässt readOnly und inputMode=none nicht als Tastatur-Fokus gelten", () => {
    const input = document.createElement("input");
    input.type = "text";
    expect(phoneTextEntryAllowsKeyboard(input)).toBe(true);
    input.readOnly = true;
    expect(phoneTextEntryAllowsKeyboard(input)).toBe(false);
    input.readOnly = false;
    input.inputMode = "none";
    expect(phoneTextEntryAllowsKeyboard(input)).toBe(false);
  });

  it("meldet Tastatur bei Viewport-Schrumpfung oder aktivem Eingabefeld", () => {
    const baseline = 800;
    expect(
      isPhoneVirtualKeyboardOpen({
        baselineHeight: baseline,
        visualHeight: baseline - PHONE_VIRTUAL_KEYBOARD_THRESHOLD_PX,
        textEntryAllowsKeyboard: false,
      }),
    ).toBe(true);
    expect(
      isPhoneVirtualKeyboardOpen({
        baselineHeight: baseline,
        visualHeight: baseline,
        textEntryAllowsKeyboard: true,
      }),
    ).toBe(true);
    expect(
      isPhoneVirtualKeyboardOpen({
        baselineHeight: baseline,
        visualHeight: baseline,
        textEntryAllowsKeyboard: false,
      }),
    ).toBe(false);
  });

  it("misst den Tastatur-Überhang unten ohne das Layout zu stauchen", () => {
    expect(
      measurePhoneKeyboardBottomInsetPx({
        innerHeight: 800,
        visualHeight: 800,
        visualOffsetTop: 0,
      }),
    ).toBe(0);
    expect(
      measurePhoneKeyboardBottomInsetPx({
        innerHeight: 800,
        visualHeight: 500,
        visualOffsetTop: 0,
      }),
    ).toBe(300);
    expect(
      measurePhoneKeyboardBottomInsetPx({
        innerHeight: 800,
        visualHeight: 500,
        visualOffsetTop: 80,
      }),
    ).toBe(220);
  });
});
