import { describe, expect, it } from "vitest";
import {
  cellAddress,
  columnLabel,
  evaluateCellDisplay,
  parseCellRef,
  suggestAutoSum,
  toExcelFormula,
} from "../sheet-formulas";

function grid(rows: string[][]): string[][] {
  return rows;
}

describe("cell refs", () => {
  it("wandelt Spalten und Adressen", () => {
    expect(columnLabel(0)).toBe("A");
    expect(columnLabel(26)).toBe("AA");
    expect(parseCellRef("B3")).toEqual({ r: 2, c: 1 });
    expect(cellAddress(2, 1)).toBe("B3");
  });
});

describe("evaluateCellDisplay", () => {
  it("berechnet SUMME über einen Bereich", () => {
    const rows = grid([
      ["10", ""],
      ["20", ""],
      ["30", ""],
      ["=SUMME(A1:A3)", ""],
    ]);
    expect(evaluateCellDisplay(rows, 3, 0)).toBe("60");
  });

  it("versteht SUM und englische Komma-Argumente", () => {
    const rows = grid([["=SUM(1.5, 2.5)"]]);
    expect(evaluateCellDisplay(rows, 0, 0, { decimalComma: false })).toBe("4");
  });

  it("versteht deutsche Dezimalzahlen und Semikolon", () => {
    const rows = grid([["=SUMME(1,5; 2,5)"]]);
    expect(evaluateCellDisplay(rows, 0, 0)).toBe("4");
  });

  it("berechnet MITTELWERT, ANZAHL, MIN, MAX", () => {
    const rows = grid([
      ["4", "8", ""],
      ["=MITTELWERT(A1:B1)", "=ANZAHL(A1:B1)", "=MAX(A1:B1)"],
    ]);
    expect(evaluateCellDisplay(rows, 1, 0)).toBe("6");
    expect(evaluateCellDisplay(rows, 1, 1)).toBe("2");
    expect(evaluateCellDisplay(rows, 1, 2)).toBe("8");
  });

  it("wertet WENN und Vergleiche aus", () => {
    const rows = grid([
      ["12", ""],
      ['=WENN(A1>10;"Ja";"Nein")', ""],
    ]);
    expect(evaluateCellDisplay(rows, 1, 0)).toBe("Ja");
  });

  it("folgt Zellbezügen und erkennt Zirkel", () => {
    const ok = grid([["5"], ["=A1+2"]]);
    expect(evaluateCellDisplay(ok, 1, 0)).toBe("7");
    const loop = grid([["=A2"], ["=A1"]]);
    expect(evaluateCellDisplay(loop, 0, 0)).toBe("#ZIRKEL!");
  });

  it("liefert #DIV/0! und #NAME?", () => {
    expect(evaluateCellDisplay([["=1/0"]], 0, 0)).toBe("#DIV/0!");
    expect(evaluateCellDisplay([["=FOO(1)"]], 0, 0)).toBe("#NAME?");
  });
});

describe("suggestAutoSum", () => {
  it("fasst Zahlen oberhalb der Zelle zusammen", () => {
    const rows = grid([["1"], ["2"], ["3"], [""]]);
    expect(suggestAutoSum(rows, 3, 0, "de")).toBe("=SUMME(A1:A3)");
  });
});

describe("toExcelFormula", () => {
  it("übersetzt deutsche Funktionsnamen", () => {
    expect(toExcelFormula("=SUMME(A1:A3)")).toBe("SUM(A1:A3)");
    expect(toExcelFormula("=WENN(A1>1;1;0)")).toBe("IF(A1>1;1;0)");
  });
});
