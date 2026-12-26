import { describe, expect, it } from "vitest";
import { toggleTaskTag } from "@/lib/tasks/toggle-task-tag";

describe("toggleTaskTag", () => {
  it("fügt einen neuen Tag an", () => {
    expect(toggleTaskTag(["A"], "B")).toEqual(["A", "B"]);
  });

  it("entfernt denselben Tag case-insensitive", () => {
    expect(toggleTaskTag(["Dringend"], "dringend")).toEqual([]);
  });

  it("ignoriert Leerstring", () => {
    expect(toggleTaskTag(["A"], "  ")).toEqual(["A"]);
  });
});
