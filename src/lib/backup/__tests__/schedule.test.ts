// Muss vor dem Import der zu testenden Datei stehen.
process.env.TZ = "Europe/Berlin";

import { describe, expect, it } from "vitest";

import { isDue, isOverdue, nextDue, type BackupSchedule } from "@/lib/backup/schedule";

const daily: BackupSchedule = {
  enabled: true,
  frequency: "daily",
  timeOfDay: "03:00",
  weekday: null,
};

const weekly: BackupSchedule = {
  enabled: true,
  frequency: "weekly",
  timeOfDay: "03:00",
  // 0 = Sonntag, 1 = Montag …
  weekday: 1,
};

describe("nextDue", () => {
  it("liefert null, wenn die Automatik aus ist", () => {
    expect(nextDue({ ...daily, enabled: false }, null, new Date())).toBeNull();
  });

  it("täglich: nächster Termin ist heute, wenn die Uhrzeit noch bevorsteht", () => {
    const now = new Date(2026, 6, 26, 1, 0, 0);
    const next = nextDue(daily, null, now);
    expect(next?.getDate()).toBe(26);
    expect(next?.getHours()).toBe(3);
    expect(next?.getMinutes()).toBe(0);
  });

  it("täglich: nächster Termin ist morgen, wenn die Uhrzeit vorbei ist", () => {
    const now = new Date(2026, 6, 26, 5, 0, 0);
    const next = nextDue(daily, null, now);
    expect(next?.getDate()).toBe(27);
    expect(next?.getHours()).toBe(3);
  });

  it("täglich: rechnet über den Monatswechsel", () => {
    const now = new Date(2026, 6, 31, 5, 0, 0);
    const next = nextDue(daily, null, now);
    expect(next?.getMonth()).toBe(7);
    expect(next?.getDate()).toBe(1);
  });

  it("täglich: rechnet über den Jahreswechsel", () => {
    const now = new Date(2026, 11, 31, 5, 0, 0);
    const next = nextDue(daily, null, now);
    expect(next?.getFullYear()).toBe(2027);
    expect(next?.getMonth()).toBe(0);
    expect(next?.getDate()).toBe(1);
  });

  it("wöchentlich: springt auf den nächsten Montag", () => {
    // 2026-07-26 ist ein Sonntag.
    const now = new Date(2026, 6, 26, 5, 0, 0);
    const next = nextDue(weekly, null, now);
    expect(next?.getDay()).toBe(1);
    expect(next?.getDate()).toBe(27);
  });

  it("wöchentlich: bleibt heute, wenn der Wochentag stimmt und die Zeit bevorsteht", () => {
    // 2026-07-27 ist ein Montag.
    const now = new Date(2026, 6, 27, 1, 0, 0);
    const next = nextDue(weekly, null, now);
    expect(next?.getDate()).toBe(27);
  });

  it("wöchentlich: springt eine Woche weiter, wenn die Zeit heute vorbei ist", () => {
    const now = new Date(2026, 6, 27, 5, 0, 0);
    const next = nextDue(weekly, null, now);
    expect(next?.getDate()).toBe(3);
    expect(next?.getMonth()).toBe(7);
  });

  it("liegt immer in der Zukunft — auch in der Nacht der Zeitumstellung", () => {
    // In Europe/Berlin wird am 2026-03-29 von 02:00 auf 03:00 gestellt.
    const schedule: BackupSchedule = { ...daily, timeOfDay: "02:30" };
    const now = new Date(2026, 2, 29, 1, 0, 0);
    const next = nextDue(schedule, null, now);
    expect(next).not.toBeNull();
    expect(next!.getTime()).toBeGreaterThan(now.getTime());
  });

  it("liegt immer in der Zukunft — auch in der Nacht der Herbst-Zeitumstellung, wenn der Tag 25 Stunden hat", () => {
    // In Europe/Berlin wird am 2026-10-25 von 03:00 auf 02:00 zurückgestellt —
    // der Kalendertag hat real 25 Stunden. Bei fester 24h-Millisekundenaddition
    // würde die Vorrück-Schleife denselben Kandidaten immer wieder erzeugen.
    const schedule: BackupSchedule = { ...daily, timeOfDay: "00:00" };
    const now = new Date(2026, 9, 25, 0, 5, 0);
    const next = nextDue(schedule, null, now);
    expect(next).not.toBeNull();
    expect(next!.getTime()).toBeGreaterThan(now.getTime());
  });

  it("liegt immer in der Zukunft — Frühjahrs-Umstellung, wenn die Vorrück-Schleife tatsächlich läuft", () => {
    // Anders als im Test oben steht die Zieluhrzeit hier bereits VOR "now" am
    // Umstellungstag selbst, sodass die Vorrück-Schleife mindestens einmal
    // durchläuft (statt wie im schwachen Ausgangstest gar nicht zu greifen).
    const schedule: BackupSchedule = { ...daily, timeOfDay: "01:00" };
    const now = new Date(2026, 2, 29, 10, 0, 0);
    const next = nextDue(schedule, null, now);
    expect(next).not.toBeNull();
    expect(next!.getTime()).toBeGreaterThan(now.getTime());
  });
});

describe("isDue", () => {
  it("ist nicht fällig, wenn die Automatik aus ist", () => {
    const now = new Date(2026, 6, 26, 4, 0, 0);
    expect(isDue({ ...daily, enabled: false }, null, now)).toBe(false);
  });

  it("ist fällig, wenn es noch keinen Lauf gab und die Uhrzeit vorbei ist", () => {
    const now = new Date(2026, 6, 26, 4, 0, 0);
    expect(isDue(daily, null, now)).toBe(true);
  });

  it("ist nicht fällig, wenn der letzte Lauf jünger als das Intervall ist", () => {
    const now = new Date(2026, 6, 26, 4, 0, 0);
    const lastRun = new Date(2026, 6, 26, 3, 0, 0);
    expect(isDue(daily, lastRun, now)).toBe(false);
  });

  it("ist fällig, wenn der letzte Lauf älter als ein Intervall ist", () => {
    const now = new Date(2026, 6, 26, 4, 0, 0);
    const lastRun = new Date(2026, 6, 24, 3, 0, 0);
    expect(isDue(daily, lastRun, now)).toBe(true);
  });

  it("wartet die Karenzzeit ab", () => {
    // Termin war 03:00, jetzt ist 03:05, Karenz 15 Minuten → noch nicht.
    const now = new Date(2026, 6, 26, 3, 5, 0);
    const lastRun = new Date(2026, 6, 24, 3, 0, 0);
    expect(isDue(daily, lastRun, now, 15)).toBe(false);
    expect(isDue(daily, lastRun, new Date(2026, 6, 26, 3, 20, 0), 15)).toBe(true);
  });

  it("wöchentlich: ist fällig am konfigurierten Wochentag, wenn das Intervall überschritten ist", () => {
    // 2026-07-27 und 2026-07-13 sind beide Montage.
    const now = new Date(2026, 6, 27, 4, 0, 0);
    const lastRun = new Date(2026, 6, 13, 3, 0, 0);
    expect(isDue(weekly, lastRun, now)).toBe(true);
  });

  it("wöchentlich: ist nicht fällig an einem falschen Wochentag, auch wenn das Intervall überschritten ist", () => {
    // 2026-07-29 ist ein Mittwoch, 2026-07-13 ein Montag — Intervall (16 Tage)
    // ist längst überschritten, aber der Wochentag passt nicht.
    const now = new Date(2026, 6, 29, 4, 0, 0);
    const lastRun = new Date(2026, 6, 13, 3, 0, 0);
    expect(isDue(weekly, lastRun, now)).toBe(false);
  });
});

describe("isOverdue", () => {
  it("ist nicht überfällig, wenn die Automatik aus ist", () => {
    const now = new Date(2026, 6, 29, 4, 0, 0);
    const lastRun = new Date(2026, 5, 1, 3, 0, 0);
    expect(isOverdue({ ...weekly, enabled: false }, lastRun, now)).toBe(false);
  });

  it("wöchentlich: ist an einem Nicht-Zieltag überfällig, wenn der letzte Lauf mehr als eine Woche her ist", () => {
    // 2026-07-29 ist ein Mittwoch (nicht der konfigurierte Montag),
    // der letzte Lauf war am 2026-07-13 — 16 Tage zuvor.
    const now = new Date(2026, 6, 29, 4, 0, 0);
    const lastRun = new Date(2026, 6, 13, 3, 0, 0);
    expect(isOverdue(weekly, lastRun, now)).toBe(true);
  });

  it("wöchentlich: ist an einem Nicht-Zieltag nicht überfällig, wenn der letzte Lauf innerhalb des Intervalls liegt", () => {
    // 2026-07-29 ist ein Mittwoch, der letzte Lauf war zwei Tage zuvor.
    const now = new Date(2026, 6, 29, 4, 0, 0);
    const lastRun = new Date(2026, 6, 27, 3, 0, 0);
    expect(isOverdue(weekly, lastRun, now)).toBe(false);
  });

  it("täglich: ist überfällig, wenn der letzte Lauf älter als ein Tag ist", () => {
    const now = new Date(2026, 6, 26, 4, 0, 0);
    const lastRun = new Date(2026, 6, 24, 3, 0, 0);
    expect(isOverdue(daily, lastRun, now)).toBe(true);
  });

  it("ohne Vorgänger: überfällig, sobald der heutige Zieltermin samt Karenzzeit verstrichen ist", () => {
    const now = new Date(2026, 6, 26, 4, 0, 0);
    expect(isOverdue(daily, null, now)).toBe(true);
  });

  it("ohne Vorgänger: nicht überfällig, solange die heutige Zieluhrzeit noch bevorsteht", () => {
    const now = new Date(2026, 6, 26, 1, 0, 0);
    expect(isOverdue(daily, null, now)).toBe(false);
  });
});

describe("Zeitformat (parseTimeOfDay über nextDue)", () => {
  it("leerer String fällt auf den Standard 03:00 zurück", () => {
    const schedule: BackupSchedule = { ...daily, timeOfDay: "" };
    const now = new Date(2026, 6, 26, 1, 0, 0);
    const next = nextDue(schedule, null, now);
    expect(next?.getHours()).toBe(3);
    expect(next?.getMinutes()).toBe(0);
  });

  it("nicht-numerischer Text fällt auf den Standard 03:00 zurück", () => {
    const schedule: BackupSchedule = { ...daily, timeOfDay: "abc" };
    const now = new Date(2026, 6, 26, 1, 0, 0);
    const next = nextDue(schedule, null, now);
    expect(next?.getHours()).toBe(3);
    expect(next?.getMinutes()).toBe(0);
  });

  it("fehlender Doppelpunkt fällt auf den Standard 03:00 zurück", () => {
    const schedule: BackupSchedule = { ...daily, timeOfDay: "0300" };
    const now = new Date(2026, 6, 26, 1, 0, 0);
    const next = nextDue(schedule, null, now);
    expect(next?.getHours()).toBe(3);
    expect(next?.getMinutes()).toBe(0);
  });

  it("Werte außerhalb des gültigen Bereichs werden geklemmt, nicht verworfen", () => {
    const schedule: BackupSchedule = { ...daily, timeOfDay: "25:99" };
    const now = new Date(2026, 6, 26, 1, 0, 0);
    const next = nextDue(schedule, null, now);
    expect(next?.getHours()).toBe(23);
    expect(next?.getMinutes()).toBe(59);
  });
});
