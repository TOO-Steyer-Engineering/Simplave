import { describe, expect, it } from "vitest";
import {
  applyDragToPlanDates,
  buildPortfolioTimelineWindow,
  isDragMode,
  pxDeltaToDays,
  shiftYmd,
  type DragMode,
} from "@/lib/projects/portfolio-timeline-window";

describe("buildPortfolioTimelineWindow", () => {
  it("spannt vom Monatsersten bis zum letzten Tag des Endmonats", () => {
    const w = buildPortfolioTimelineWindow("2026-01", "2026-03")!;
    expect(w.months.map((m) => m.key)).toEqual(["2026-01", "2026-02", "2026-03"]);
    expect(w.totalDays).toBe(89); // 31 + 28 + 31 = 90 Tage, 89 Abstände
  });

  it("füllt die Achse lückenlos", () => {
    const w = buildPortfolioTimelineWindow("2026-01", "2026-12")!;
    expect(w.months[0].leftPct).toBe(0);
    const last = w.months[w.months.length - 1];
    expect(last.leftPct + last.widthPct).toBeCloseTo(100, 5);
    // Prüfe Kontiguität zwischen benachbarten Monaten
    for (let i = 0; i < w.months.length - 1; i++) {
      expect(w.months[i].leftPct + w.months[i].widthPct).toBeCloseTo(
        w.months[i + 1].leftPct,
        5,
      );
    }
  });

  it("füllt mehrjähriges Fenster lückenlos", () => {
    const w = buildPortfolioTimelineWindow("2026-11", "2027-02")!;
    expect(w.months[0].leftPct).toBe(0);
    const last = w.months[w.months.length - 1];
    expect(last.leftPct + last.widthPct).toBeCloseTo(100, 5);
    // Prüfe Kontiguität auch über Jahreswechsel hinweg
    for (let i = 0; i < w.months.length - 1; i++) {
      expect(w.months[i].leftPct + w.months[i].widthPct).toBeCloseTo(
        w.months[i + 1].leftPct,
        5,
      );
    }
  });

  it("berücksichtigt den Schalttag", () => {
    const leap = buildPortfolioTimelineWindow("2028-02", "2028-02")!;
    expect(leap.totalDays).toBe(28); // 29 Tage, 28 Abstände
    const normal = buildPortfolioTimelineWindow("2026-02", "2026-02")!;
    expect(normal.totalDays).toBe(27);
  });

  it("weist ungültige oder verdrehte Eingaben zurück", () => {
    expect(buildPortfolioTimelineWindow("2026-13", "2026-14")).toBeNull();
    expect(buildPortfolioTimelineWindow("2026-06", "2026-01")).toBeNull();
    expect(buildPortfolioTimelineWindow("Juli", "August")).toBeNull();
  });
});

describe("pxDeltaToDays", () => {
  it("rechnet Pixel auf ganze Tage", () => {
    expect(pxDeltaToDays(100, 1000, 100)).toBe(10);
    expect(pxDeltaToDays(-100, 1000, 100)).toBe(-10);
    expect(pxDeltaToDays(4, 1000, 100)).toBe(0); // rastet auf 0 Tage
  });

  it("liefert 0 statt NaN bei Breite 0", () => {
    expect(pxDeltaToDays(50, 0, 100)).toBe(0);
  });
});

describe("shiftYmd", () => {
  it("verschiebt über Monats- und Jahresgrenzen", () => {
    expect(shiftYmd("2026-01-31", 1)).toBe("2026-02-01");
    expect(shiftYmd("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftYmd("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftYmd("2028-03-01", -1)).toBe("2028-02-29");
  });

  it("gibt null bei ungültigem Datum", () => {
    expect(shiftYmd("kein-datum", 1)).toBeNull();
  });
});

describe("applyDragToPlanDates", () => {
  it("verschiebt beide Termine und behält die Dauer", () => {
    expect(applyDragToPlanDates("move", "2026-01-01", "2026-01-31", 5)).toEqual({
      start: "2026-01-06",
      end: "2026-02-05",
    });
  });

  it("ändert beim Randziehen nur eine Seite", () => {
    expect(applyDragToPlanDates("start", "2026-01-01", "2026-01-31", 5)).toEqual({
      start: "2026-01-06",
      end: "2026-01-31",
    });
    expect(applyDragToPlanDates("end", "2026-01-01", "2026-01-31", -5)).toEqual({
      start: "2026-01-01",
      end: "2026-01-26",
    });
  });

  it("lässt den Balken nicht in sich zusammenfallen", () => {
    expect(applyDragToPlanDates("start", "2026-01-01", "2026-01-05", 10)).toBeNull();
    expect(applyDragToPlanDates("end", "2026-01-01", "2026-01-05", -10)).toBeNull();
  });

  it("tut nichts bei null Tagen", () => {
    expect(applyDragToPlanDates("move", "2026-01-01", "2026-01-31", 0)).toBeNull();
  });

  it("verschiebt auch rückwärts (negative Tage) beim Verschieben", () => {
    expect(applyDragToPlanDates("move", "2026-03-10", "2026-03-20", -9)).toEqual({
      start: "2026-03-01",
      end: "2026-03-11",
    });
  });

  it("erlaubt einen eintägigen Balken, wenn Start und Ende zusammenfallen (keine Kollaps-Prüfung schlägt hier fehl)", () => {
    // Start wird bis exakt ans Ende herangezogen — erlaubt, nur "Ende vor Start" ist verboten.
    expect(applyDragToPlanDates("start", "2026-01-01", "2026-01-05", 4)).toEqual({
      start: "2026-01-05",
      end: "2026-01-05",
    });
    expect(applyDragToPlanDates("end", "2026-01-05", "2026-01-09", -4)).toEqual({
      start: "2026-01-05",
      end: "2026-01-05",
    });
  });

  it("behandelt einen unbekannten Modus wie das Feld, in das er per Ternary fällt (Absicherung liegt beim Aufrufer über isDragMode)", () => {
    // Dokumentiert das aktuelle (nicht ideale) Verhalten der reinen Funktion,
    // falls doch ein ungeprüfter Wert durchrutscht — der Aufrufer in
    // PortfolioTimelineClient.tsx muss daher vorher mit isDragMode filtern.
    const unbekannt = "rotate" as DragMode;
    expect(applyDragToPlanDates(unbekannt, "2026-01-01", "2026-01-31", 5)).toEqual({
      start: "2026-01-06",
      end: "2026-02-05",
    });
  });
});

describe("isDragMode", () => {
  it("akzeptiert genau die drei bekannten Modi", () => {
    expect(isDragMode("move")).toBe(true);
    expect(isDragMode("start")).toBe(true);
    expect(isDragMode("end")).toBe(true);
  });

  it("weist unbekannte oder leere Werte zurück", () => {
    expect(isDragMode("rotate")).toBe(false);
    expect(isDragMode("")).toBe(false);
    expect(isDragMode("MOVE")).toBe(false);
  });
});
