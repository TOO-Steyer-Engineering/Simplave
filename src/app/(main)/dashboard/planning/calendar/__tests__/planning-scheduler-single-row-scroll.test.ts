import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  measureSingleRowViewportHeightPx,
  PLANNING_WEEK_RESOURCE_TABLE_WIDTH_PX,
  resolveSingleRowMinHeight,
  SINGLE_ROW_OVERFLOW_SLACK_PX,
} from "../planning-scheduler-layout";

describe("Wochen-Ressourcenspalte", () => {
  it("ist breit genug für Avatar und Vorname", () => {
    expect(PLANNING_WEEK_RESOURCE_TABLE_WIDTH_PX).toBeGreaterThanOrEqual(176);
  });
});

describe("Einzelperson-Planung: keine Viewport-Scrollbar", () => {
  it("setzt die Zeilenhöhe unter die gemessene Content-Höhe", () => {
    expect(resolveSingleRowMinHeight(1006)).toBe(1006 - SINGLE_ROW_OVERFLOW_SLACK_PX);
    expect(resolveSingleRowMinHeight(1006)).toBeLessThan(1006);
  });

  it("misst die Viewport-Höhe über scheduler-bg, nicht über die Event-Zeile", () => {
    // Regression: .scheduler-content folgt nur event-container (z. B. Floor 160px).
    // .scheduler-bg ist absolut auf den Library-Viewport gestreckt und trägt die volle Höhe.
    expect(
      measureSingleRowViewportHeightPx({
        parentClientHeight: 972,
        headerHeightPx: 113,
        schedulerBgClientHeight: 859,
        schedulerContentClientHeight: 160,
      }),
    ).toBe(859);
  });

  it("fällt auf Parent minus Kopfzeile zurück, wenn scheduler-bg noch fehlt", () => {
    expect(
      measureSingleRowViewportHeightPx({
        parentClientHeight: 972,
        headerHeightPx: 113,
        schedulerBgClientHeight: 0,
        schedulerContentClientHeight: 48,
      }),
    ).toBe(859);
  });

  it("CSS unterdrückt overflow-y am Scheduler-Content in der Einzelzeile", () => {
    const css = readFileSync(resolve(__dirname, "../planning-scheduler.css"), "utf8");
    expect(css).toContain("[data-planning-single-row]");
    expect(css).toMatch(/data-planning-single-row[\s\S]*overflow-y:\s*hidden/);
  });

  it("Client markiert die Einzelperson-Ansicht am Scroll-Host", () => {
    const src = readFileSync(resolve(__dirname, "../PlanningSchedulerClient.tsx"), "utf8");
    expect(src).toContain("data-planning-single-row");
    expect(src).toContain("resolveSingleRowMinHeight");
    expect(src).toContain("measureSingleRowViewportHeightPx");
    expect(src).toContain(".scheduler-bg");
  });
});
