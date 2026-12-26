import { describe, expect, it } from "vitest";

import {
  captureDesignboardDocument,
  emptyDesignboardDocument,
  normalizeDesignboardTitle,
  parseDesignboardDocument,
} from "@/lib/designbook/board-document";

describe("Designbook-Dokument", () => {
  it("nimmt eine leere Skizze an", () => {
    expect(parseDesignboardDocument(emptyDesignboardDocument())?.elements).toEqual([]);
  });

  it("behält Elemente und Ausschnitt, verwirft Mitbearbeiter", () => {
    const parsed = parseDesignboardDocument({
      elements: [{ id: "a" }],
      files: { img: { id: "img" } },
      appState: { scrollX: 12, collaborators: { u: true }, zoom: { value: 1 } },
    });
    expect(parsed?.elements).toEqual([{ id: "a" }]);
    expect(parsed?.appState.scrollX).toBe(12);
    expect(parsed?.appState).not.toHaveProperty("collaborators");
  });

  it("lehnt eine Skizze ohne Elementliste ab", () => {
    expect(parseDesignboardDocument({ files: {} })).toBeNull();
  });

  it("schneidet den Titel und übernimmt die Zeichenfläche", () => {
    expect(normalizeDesignboardTitle("  Ablauf   Küche  ")).toBe("Ablauf Küche");
    const captured = captureDesignboardDocument([{ id: "box" }], { scrollY: 4 }, {});
    expect(captured?.elements).toEqual([{ id: "box" }]);
    expect(captured?.appState.scrollY).toBe(4);
  });
});
