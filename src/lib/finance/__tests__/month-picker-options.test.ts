import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { unrestrictedPickerYears } from "../month-picker-options";

describe("unrestrictedPickerYears", () => {
  it("geht von 2024 bis zum aktuellen Jahr", () => {
    expect(unrestrictedPickerYears(new Date(2026, 8, 10))).toEqual([2024, 2025, 2026]);
  });

  it("endet im Startjahr, wenn das aktuelle Jahr 2024 ist", () => {
    expect(unrestrictedPickerYears(new Date(2024, 0, 1))).toEqual([2024]);
  });

  it("enthält keine Zukunftsjahre", () => {
    const years = unrestrictedPickerYears(new Date(2026, 8, 10));
    expect(years[years.length - 1]).toBe(2026);
    expect(years[0]).toBe(2024);
  });
});

describe("MonthPicker source", () => {
  it("nutzt unrestrictedPickerYears statt 2000–2100", () => {
    const src = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), "../../../components/ui/month-picker.tsx"),
      "utf8",
    );
    expect(src).toContain("unrestrictedPickerYears()");
    expect(src).not.toMatch(/MIN_YEAR\s*=\s*2000/);
    expect(src).not.toMatch(/MAX_YEAR\s*=\s*2100/);
  });
});


describe("unrestrictedPickerYears", () => {
  it("geht von 2024 bis zum aktuellen Jahr", () => {
    expect(unrestrictedPickerYears(new Date(2026, 8, 10))).toEqual([2024, 2025, 2026]);
  });

  it("endet im Startjahr, wenn das aktuelle Jahr 2024 ist", () => {
    expect(unrestrictedPickerYears(new Date(2024, 0, 1))).toEqual([2024]);
  });

  it("enthält keine Zukunftsjahre", () => {
    const years = unrestrictedPickerYears(new Date(2026, 8, 10));
    expect(years[years.length - 1]).toBe(2026);
    expect(years[0]).toBe(2024);
  });
});
