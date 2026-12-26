/** @vitest-environment jsdom */

import { afterEach, describe, expect, it } from "vitest";
import {
  fillChatStageShellStyle,
  measureAiChatShellBounds,
} from "@/lib/ai/use-ai-chat-shell-bounds";
import { MOBILE_APP_STAGE_ATTR } from "@/lib/ui/mobile-viewport";

function stubRect(el: Element, rect: Partial<DOMRect>) {
  Object.defineProperty(el, "getBoundingClientRect", {
    configurable: true,
    value: () => ({
      x: rect.left ?? 0,
      y: rect.top ?? 0,
      left: rect.left ?? 0,
      top: rect.top ?? 0,
      right: rect.right ?? 0,
      bottom: rect.bottom ?? 0,
      width: rect.width ?? 0,
      height: rect.height ?? 0,
      toJSON: () => ({}),
    }),
  });
}

describe("measureAiChatShellBounds", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("nimmt die App-Stage oben und deckt das Phone-Dock bis zum Inset-Boden ab", () => {
    const inset = document.createElement("div");
    inset.setAttribute("data-slot", "sidebar-inset");
    stubRect(inset, { left: 0, top: 0, right: 400, bottom: 800, width: 400, height: 800 });
    const stage = document.createElement("div");
    stage.setAttribute(MOBILE_APP_STAGE_ATTR, "");
    stubRect(stage, { left: 0, top: 50, right: 400, bottom: 750, width: 400, height: 700 });
    document.body.append(inset, stage);

    expect(measureAiChatShellBounds()).toEqual({
      left: 0,
      top: 50,
      right: 400,
      bottom: 800,
      width: 400,
      height: 750,
    });
  });

  it("nutzt das Sidebar-Inset wenn keine App-Stage da ist", () => {
    const inset = document.createElement("div");
    inset.setAttribute("data-slot", "sidebar-inset");
    stubRect(inset, { left: 0, top: 41, right: 1200, bottom: 900, width: 1200, height: 859 });
    document.body.append(inset);

    expect(measureAiChatShellBounds()).toEqual({
      left: 0,
      top: 41,
      right: 1200,
      bottom: 900,
      width: 1200,
      height: 859,
    });
  });

  it("lässt die Tablet-Schiene frei, weil das Inset rechts daneben liegt", () => {
    const inset = document.createElement("div");
    inset.setAttribute("data-slot", "sidebar-inset");
    stubRect(inset, { left: 86, top: 0, right: 1194, bottom: 834, width: 1108, height: 834 });
    document.body.append(inset);

    expect(measureAiChatShellBounds()).toEqual({
      left: 86,
      top: 0,
      right: 1194,
      bottom: 834,
      width: 1108,
      height: 834,
    });
  });
});

describe("fillChatStageShellStyle", () => {
  it("hält Phone/Tablet-Overlays auf 100lvh, damit die Tastatur die Nachrichtenzeile nicht nach oben schiebt", () => {
    expect(
      fillChatStageShellStyle({
        left: 86,
        top: 50,
        right: 1194,
        bottom: 834,
        width: 1108,
        height: 784,
      }),
    ).toEqual({
      top: 0,
      bottom: 0,
      left: 86,
      width: 1108,
      height: "100lvh",
      maxHeight: "100lvh",
    });
  });
});
