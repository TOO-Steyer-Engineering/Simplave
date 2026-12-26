// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";

import {
  PUNCH_OFFLINE_QUEUE_KEY,
  combineLocalDateTime,
  isNetworkFailure,
  queueManualPunch,
  readPendingManualPunches,
  removePendingManualPunch,
} from "@/lib/hr/punch-offline-queue";

describe("punch-offline-queue", () => {
  beforeEach(() => window.localStorage.clear());

  it("legt Einträge ab und entfernt sie nach dem Senden", () => {
    expect(
      queueManualPunch({
        workDate: "2026-12-13",
        startedAt: "2026-12-13T07:00:00.000Z",
        endedAt: "2026-12-13T15:00:00.000Z",
        projectId: "p1",
      }),
    ).toBe(true);
    const [row] = readPendingManualPunches();
    expect(row.workDate).toBe("2026-12-13");
    removePendingManualPunch(row.id);
    expect(readPendingManualPunches()).toEqual([]);
    expect(window.localStorage.getItem(PUNCH_OFFLINE_QUEUE_KEY)).toBeNull();
  });

  it("verträgt kaputten Speicherinhalt", () => {
    window.localStorage.setItem(PUNCH_OFFLINE_QUEUE_KEY, "{kaputt");
    expect(readPendingManualPunches()).toEqual([]);
  });

  it("erkennt Netzfehler, aber keine fachlichen Fehler", () => {
    expect(isNetworkFailure(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkFailure(new Error("PUNCH_MANUAL_OVERLAP"))).toBe(false);
  });

  it("setzt Datum und Uhrzeit lokal zusammen", () => {
    const iso = combineLocalDateTime("2026-12-13", "08:30");
    const local = new Date(iso);
    expect(local.getFullYear()).toBe(2026);
    expect(local.getDate()).toBe(13);
    expect(local.getHours()).toBe(8);
    expect(local.getMinutes()).toBe(30);
  });
});
