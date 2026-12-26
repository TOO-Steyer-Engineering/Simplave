import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(__dirname, "../planning-scheduler.css"), "utf8");
const client = readFileSync(resolve(__dirname, "../PlanningSchedulerClient.tsx"), "utf8");

describe("Planungskalender: Toolbar-Reihenfolge", () => {
  it("setzt Heute und Ansichts-Select links, Datum rechts, ohne Radio-Leiste", () => {
    expect(css).toMatch(
      /\.ant-row-space-between > \.ant-col:nth-child\(1\) \{[\s\S]*?order:\s*1/,
    );
    expect(css).toMatch(
      /\.ant-row-space-between > \.ant-col:nth-child\(2\) \{[\s\S]*?order:\s*2/,
    );
    expect(css).toMatch(
      /\.ant-row-space-between > \.ant-col:nth-child\(3\) \{[\s\S]*?display:\s*none/,
    );
    expect(css).not.toMatch(
      /\.ant-row-space-between > \.ant-col:nth-child\(2\) \{[\s\S]*?flex:\s*0 0 100%/,
    );
    expect(client).toContain("PlanningSchedulerViewSelect");
  });
});

describe("Planungskalender: Header und Raster bleiben gekoppelt", () => {
  it("macht den Header-Wrapper nicht zum eigenen Horizontal-Scroller", () => {
    expect(css).not.toMatch(
      /\.planning-scheduler \.scheduler-view\s*,\s*\.planning-scheduler \.scheduler-view > div \{[\s\S]*?overflow-x:\s*auto\s*!important/,
    );
    expect(css).toMatch(
      /\.planning-scheduler \.scheduler-view > div:first-child[\s\S]{0,80}overflow-x:\s*hidden\s*!important/,
    );
  });

  it("lässt nur die Content-Spur in der Woche horizontal scrollen", () => {
    expect(css).toMatch(
      /\.planning-scheduler \.scheduler-view > div:last-child[\s\S]{0,80}overflow-x:\s*auto\s*!important/,
    );
  });

  it("gibt Header-th auf Mobile dieselbe Mindestbreite wie den Tageszellen", () => {
    const mobileBlock = css.match(/@media \(max-width:\s*767px\) \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(mobileBlock).toContain("scheduler-bg-table th");
    expect(mobileBlock).toContain("min-width: 4.5rem");
  });
});

describe("Planungskalender: Legende bleibt sichtbar", () => {
  it("zieht die eingebettete Shell nicht mit -mb-4 in die Panel-Clipzone", () => {
    expect(client).not.toMatch(/embedded[\s\S]{0,80}-mx-4 -mb-4/);
  });

  it("lässt nur das Raster horizontal bleeden, nicht die Legende", () => {
    expect(client).toMatch(/embedded && "-mx-4"/);
    expect(client).toMatch(/embedded \? "px-0 pt-3 pb-0" : "px-4 py-3"/);
  });

  it("clippt umbrochene Legenden-Chips auf Mobile nicht per max-height", () => {
    expect(css).not.toMatch(/\.planning-scheduler-legend \{[\s\S]{0,120}max-height:\s*4\.5rem/);
  });
});

describe("Planungskalender: Wochenende folgt dem Theme", () => {
  it("setzt Library-Wochenendfarben auf Shell-Tokens statt Pink", () => {
    expect(client).toContain('nonWorkingTimeHeadBgColor: "var(--planning-weekend-bg)"');
    expect(client).toContain('nonWorkingTimeBodyBgColor: "var(--planning-weekend-bg)"');
    expect(client).toContain('nonWorkingTimeHeadColor: "var(--planning-weekend-fg)"');
    expect(client).not.toContain("#fff0f6");
  });

  it("definiert Dark-Mode-Kontrast für Wochenend-Zellen", () => {
    expect(css).toContain("--planning-weekend-fg:");
    expect(css).toMatch(
      /html\.dark \.planning-scheduler \{[\s\S]*--planning-weekend-bg:[\s\S]*--planning-weekend-fg:/,
    );
  });
});
