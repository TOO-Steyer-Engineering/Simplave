/** @vitest-environment jsdom */

import { describe, expect, it } from "vitest";
import {
  isEditableCellCancelReason,
  isPortaledOverlayTarget,
  shouldCloseEditableCell,
} from "@/lib/ui/is-portaled-overlay-target";

describe("isPortaledOverlayTarget", () => {
  it("erkennt Select-Content", () => {
    const root = document.createElement("div");
    root.setAttribute("data-slot", "select-content");
    const option = document.createElement("div");
    root.appendChild(option);
    document.body.appendChild(root);
    expect(isPortaledOverlayTarget(option)).toBe(true);
    expect(isPortaledOverlayTarget(document.body)).toBe(false);
    root.remove();
  });

  it("erkennt Dialog", () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    const inner = document.createElement("button");
    dialog.appendChild(inner);
    document.body.appendChild(dialog);
    expect(isPortaledOverlayTarget(inner)).toBe(true);
    dialog.remove();
  });
});

describe("shouldCloseEditableCell", () => {
  it("öffnet bei nextOpen", () => {
    expect(shouldCloseEditableCell(true, "trigger-press", null)).toBe("open");
  });

  it("schließt bei Outside-Press auf eine fremde Zelle", () => {
    expect(shouldCloseEditableCell(false, "outside-press", document.body)).toBe("close");
  });

  it("ignoriert Outside-Press in einem Select", () => {
    const root = document.createElement("div");
    root.setAttribute("data-slot", "select-content");
    document.body.appendChild(root);
    expect(shouldCloseEditableCell(false, "outside-press", root)).toBe("ignore");
    root.remove();
  });

  it("schließt bei Escape", () => {
    expect(shouldCloseEditableCell(false, "escape-key", null)).toBe("close");
    expect(isEditableCellCancelReason("escape-key")).toBe(true);
    expect(isEditableCellCancelReason("outside-press")).toBe(false);
  });
});
