import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import {
  dayDiff,
  formatLocalYmd,
  inclusiveDurationDays,
  parseYmd,
  resolveProjectTimeline,
} from "@/lib/projects/project-timeline";

const ms = (ymd: string): number => {
  const d = parseYmd(ymd);
  if (!d) throw new Error(`ungültiges Datum: ${ymd}`);
  return d.getTime();
};

describe("Datums-Helfer", () => {
  it("parst ein gültiges Datum und weist ungültige zurück", () => {
    expect(formatLocalYmd(parseYmd("2026-07-26")!)).toBe("2026-07-26");
    expect(parseYmd("2026-02-30")).toBeNull();
    expect(parseYmd("kein-datum")).toBeNull();
  });

  it("rechnet über Monats- und Jahresgrenzen", () => {
    expect(dayDiff(parseYmd("2026-01-31")!, parseYmd("2026-02-01")!)).toBe(1);
    expect(dayDiff(parseYmd("2026-12-31")!, parseYmd("2027-01-01")!)).toBe(1);
  });

  it("berücksichtigt das Schaltjahr 2028", () => {
    expect(dayDiff(parseYmd("2028-02-28")!, parseYmd("2028-03-01")!)).toBe(2);
    expect(
      inclusiveDurationDays(parseYmd("2028-02-01")!, parseYmd("2028-02-29")!),
    ).toBe(29);
  });
});

describe("resolveProjectTimeline mit window", () => {
  const window = { startMs: ms("2026-01-01"), endMs: ms("2026-12-31") };

  it("legt den Plan-Balken relativ zum Fenster, nicht zum Projekt", () => {
    const timeline = resolveProjectTimeline({
      plannedStart: "2026-04-01",
      plannedEnd: "2026-06-30",
      window,
    });
    expect(timeline).not.toBeNull();
    // 1. April ist Tag 90 von 364 → rund 24,7 %
    expect(timeline!.layout.planLeftPct).toBeGreaterThan(24);
    expect(timeline!.layout.planLeftPct).toBeLessThan(25);
    expect(timeline!.layout.planWidthPct).toBeGreaterThan(24);
    expect(timeline!.layout.planWidthPct).toBeLessThan(26);
  });

  it("schneidet Balken am Fensterrand ab", () => {
    // Fall 1: plannedStart vor window, plannedEnd darin → linker Rand wird 0
    const timeline1 = resolveProjectTimeline({
      plannedStart: "2025-06-01",
      plannedEnd: "2026-03-31",
      window,
    });
    expect(timeline1!.layout.planLeftPct).toBe(0);
    expect(timeline1!.layout.planRightPct).toBeLessThanOrEqual(100);

    // Fall 2: plannedEnd nach window.endMs → rechter Rand wird 100
    const timeline2 = resolveProjectTimeline({
      plannedStart: "2026-11-01",
      plannedEnd: "2027-02-01",
      window,
    });
    expect(timeline2!.layout.planRightPct).toBe(100);
    expect(timeline2!.layout.planLeftPct).toBeGreaterThanOrEqual(0);
  });

  it("liefert null, wenn Plandaten fehlen", () => {
    expect(
      resolveProjectTimeline({ plannedStart: "2026-04-01", plannedEnd: null, window }),
    ).toBeNull();
    expect(
      resolveProjectTimeline({ plannedStart: null, plannedEnd: null, window }),
    ).toBeNull();
  });
});

describe("resolveProjectTimeline ohne window (Regression)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Setze heute auf 2026-07-26
    vi.setSystemTime(new Date(2026, 6, 26));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("zeigt Überzug an: Projekt mit Planende in der Vergangenheit, heute nach Planende", () => {
    // plannedEnd: 2026-06-30, heute: 2026-07-26 → Projekt läuft über Plan hinaus
    const timeline = resolveProjectTimeline({
      plannedStart: "2026-04-01",
      plannedEnd: "2026-06-30",
    });
    expect(timeline).not.toBeNull();
    // Der Plan liegt zwischen displayStartMs und displayEndMs (heute)
    expect(timeline!.layout.planLeftPct).toBe(0);
    // planWidthPct ist kleiner als 100, weil displayEndMs = heute > planEndMs
    expect(timeline!.layout.planWidthPct).toBeGreaterThan(0);
    expect(timeline!.layout.planWidthPct).toBeLessThan(100);
    // Das Bestandsverhalten: Überzug wird erkannt
    expect(timeline!.layout.hasOverrun).toBe(true);
    expect(timeline!.layout.overrunFillWidth).toBeGreaterThan(0);
    // Heute-Marker wird angezeigt, weil Projekt kein actualEnd hat und heute liegt im Fenster
    expect(timeline!.layout.showTodayMarker).toBe(true);
  });

  it("zeigt Heute-Marker an: Projekt einschließlich heute", () => {
    // plannedEnd: 2026-08-15, heute: 2026-07-26 → Projekt läuft noch
    const timeline = resolveProjectTimeline({
      plannedStart: "2026-06-01",
      plannedEnd: "2026-08-15",
    });
    expect(timeline).not.toBeNull();
    expect(timeline!.layout.planLeftPct).toBe(0);
    // Plan deckt vom Start bis heute und darüber hinaus ab
    expect(timeline!.layout.planWidthPct).toBe(100);
    // Kein Überzug, Projekt ist noch im Plan
    expect(timeline!.layout.hasOverrun).toBe(false);
    // Heute-Marker wird angezeigt (Projekt läuft noch)
    expect(timeline!.layout.showTodayMarker).toBe(true);
  });
});
