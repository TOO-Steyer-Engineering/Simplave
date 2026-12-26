import { describe, expect, it } from "vitest";

import { detectAtlasAnalyticsIntent, formatAnalyticsAnswer } from "../atlas-analytics";
import { selectAtlasTools } from "../atlas-tools";

describe("atlas-analytics", () => {
  it("erkennt gezählte Fragen", () => {
    expect(detectAtlasAnalyticsIntent("wie viele rechnungen sind offen")?.kind).toBe(
      "open_invoices_count",
    );
    expect(detectAtlasAnalyticsIntent("wie viele aufgaben sind offen")?.kind).toBe("open_tasks_count");
    expect(detectAtlasAnalyticsIntent("wie viele sind überfällig")?.kind).toBe("overdue_count");
    expect(detectAtlasAnalyticsIntent("mach mal ne rechnung")).toBeNull();
  });

  it("formatiert die Antwort mit der Zahl", () => {
    expect(formatAnalyticsAnswer("open_invoices_count", 4)).toContain("4");
  });
});

describe("atlas-tools", () => {
  it("wählt title_search und research ohne Agent-Schleife", () => {
    const tools = selectAtlasTools("suche die notiz zum angebot");
    expect(tools.map((t) => t.id)).toContain("title_search");
    expect(selectAtlasTools("wie viele rechnungen sind offen").map((t) => t.id)).toContain(
      "analytics",
    );
  });
});
