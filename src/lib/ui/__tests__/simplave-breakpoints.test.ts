import { describe, expect, it } from "vitest";
import {
  simplaveLayoutForWidth,
  simplaveShowDayColumn,
  shouldFillChatStage,
} from "@/lib/ui/simplave-breakpoints";

describe("simplaveLayoutForWidth", () => {
  it("ordnet Phone, Tablet und Desktop den Mockup-Breakpoints zu", () => {
    expect(simplaveLayoutForWidth(390)).toBe("phone");
    expect(simplaveLayoutForWidth(767)).toBe("phone");
    expect(simplaveLayoutForWidth(768)).toBe("tablet");
    expect(simplaveLayoutForWidth(1023)).toBe("tablet");
    // iPad quer bekommt die Desktop-Ansicht (obere Leiste, keine Schiene links).
    expect(simplaveLayoutForWidth(1024)).toBe("desktop");
    expect(simplaveLayoutForWidth(1194)).toBe("desktop");
    expect(simplaveLayoutForWidth(1366)).toBe("desktop");
    expect(simplaveLayoutForWidth(1440)).toBe("desktop");
    expect(simplaveLayoutForWidth(1512)).toBe("desktop");
  });
});

describe("shouldFillChatStage", () => {
  it("füllt Chat und Atlas auf Phone und Tablet, nicht auf Desktop", () => {
    expect(shouldFillChatStage("phone")).toBe(true);
    expect(shouldFillChatStage("tablet")).toBe(true);
    expect(shouldFillChatStage("desktop")).toBe(false);
  });
});

describe("simplaveShowDayColumn", () => {
  it("öffnet die Tagesband-Spalte standardmäßig erst ab 1280px", () => {
    expect(simplaveShowDayColumn(390)).toBe(false);
    expect(simplaveShowDayColumn(1024)).toBe(false);
    expect(simplaveShowDayColumn(1194)).toBe(false);
    expect(simplaveShowDayColumn(1280)).toBe(true);
    expect(simplaveShowDayColumn(1440)).toBe(true);
  });
});
