import { describe, expect, it } from "vitest";

import { selectExpired, type RetentionCandidate } from "@/lib/backup/retention";

const now = new Date("2026-07-26T12:00:00Z");

function snapshot(id: string, daysOld: number): RetentionCandidate {
  return {
    id,
    createdAt: new Date(now.getTime() - daysOld * 24 * 60 * 60 * 1000),
  };
}

describe("selectExpired", () => {
  it("behält die N jüngsten Stände", () => {
    const snapshots = [snapshot("a", 0), snapshot("b", 1), snapshot("c", 2), snapshot("d", 3)];
    const expired = selectExpired(snapshots, { keepCount: 2, keepDays: 0 }, now);
    expect(expired.map((s) => s.id)).toEqual(["c", "d"]);
  });

  it("löscht alles über dem Höchstalter", () => {
    const snapshots = [snapshot("a", 1), snapshot("b", 10), snapshot("c", 40)];
    const expired = selectExpired(snapshots, { keepCount: 0, keepDays: 30 }, now);
    expect(expired.map((s) => s.id)).toEqual(["c"]);
  });

  it("wendet beide Grenzen unabhängig an", () => {
    const snapshots = [snapshot("a", 0), snapshot("b", 1), snapshot("c", 2), snapshot("d", 40)];
    const expired = selectExpired(snapshots, { keepCount: 3, keepDays: 30 }, now);
    expect(expired.map((s) => s.id).sort()).toEqual(["d"]);
  });

  it("löscht bei beiden Grenzen auf 0 nichts", () => {
    const snapshots = [snapshot("a", 0), snapshot("b", 400)];
    expect(selectExpired(snapshots, { keepCount: 0, keepDays: 0 }, now)).toEqual([]);
  });

  it("behält den jüngsten Stand auch wenn er zu alt ist", () => {
    const snapshots = [snapshot("a", 400)];
    expect(selectExpired(snapshots, { keepCount: 0, keepDays: 30 }, now)).toEqual([]);
  });

  it("behält den jüngsten Stand auch bei keepCount 0 und Altersgrenze", () => {
    const snapshots = [snapshot("a", 100), snapshot("b", 200)];
    const expired = selectExpired(snapshots, { keepCount: 0, keepDays: 30 }, now);
    expect(expired.map((s) => s.id)).toEqual(["b"]);
  });

  it("kommt mit einer leeren Liste zurecht", () => {
    expect(selectExpired([], { keepCount: 3, keepDays: 30 }, now)).toEqual([]);
  });

  it("sortiert unsortierte Eingaben korrekt", () => {
    const snapshots = [snapshot("c", 2), snapshot("a", 0), snapshot("d", 3), snapshot("b", 1)];
    const expired = selectExpired(snapshots, { keepCount: 2, keepDays: 0 }, now);
    expect(expired.map((s) => s.id).sort()).toEqual(["c", "d"]);
  });
});
