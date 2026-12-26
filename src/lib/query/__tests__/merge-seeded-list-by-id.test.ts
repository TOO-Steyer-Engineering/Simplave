import { describe, expect, it } from "vitest";
import {
  mergeSeededHasMore,
  mergeSeededListById,
} from "@/lib/query/merge-seeded-list-by-id";

type Row = { id: string; title: string };

function rows(count: number, prefix: string, titleFor?: (index: number) => string): Row[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}${i}`,
    title: titleFor?.(i) ?? `${prefix}${i}`,
  }));
}

describe("mergeSeededListById", () => {
  it("überschreibt, wenn der Cache nicht länger als die Seed-Seite ist", () => {
    const seed = rows(3, "s", (i) => `neu-${i}`);
    const cached = rows(3, "s", (i) => `alt-${i}`);
    expect(mergeSeededListById(seed, cached)).toEqual(seed);
    expect(mergeSeededListById(seed, undefined)).toEqual(seed);
  });

  it("aktualisiert überlappende ids aus dem 200er-Seed und behält Extra-Zeilen", () => {
    const seed = rows(200, "s", (i) => (i === 0 ? "aktualisiert" : `s${i}`));
    const extra = { id: "extra-1", title: "seite-2" };
    const cached = [
      { id: "s0", title: "alt" },
      ...rows(200, "s").slice(1),
      extra,
    ];

    const merged = mergeSeededListById(seed, cached);
    expect(merged).toHaveLength(201);
    expect(merged[0]).toEqual({ id: "s0", title: "aktualisiert" });
    expect(merged[200]).toEqual(extra);
  });
});

describe("mergeSeededHasMore", () => {
  it("hält hasMore true, wenn Extra-Zeilen existieren und der Seed weiter true ist", () => {
    expect(
      mergeSeededHasMore({
        seedHasMore: true,
        cachedHasMore: true,
        seedLength: 200,
        cachedLength: 201,
      }),
    ).toBe(true);
  });

  it("nimmt den Seed-Wert, wenn keine Extra-Zeilen existieren", () => {
    expect(
      mergeSeededHasMore({
        seedHasMore: true,
        cachedHasMore: false,
        seedLength: 200,
        cachedLength: 200,
      }),
    ).toBe(true);
  });
});
