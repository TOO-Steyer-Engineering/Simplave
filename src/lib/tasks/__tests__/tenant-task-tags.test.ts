import { describe, expect, it } from "vitest";
import { collectDistinctTaskTags, normalizeTaskTags } from "@/lib/tasks/tenant-task-tags";

describe("normalizeTaskTags", () => {
  it("trimmt, verwirft leer und behält die erste Schreibweise bei Groß/Klein", () => {
    const result = normalizeTaskTags(["  Dringend  ", "dringend", "Intern", ""]);
    expect(result).toEqual({ ok: true, tags: ["Dringend", "Intern"] });
  });

  it("lehnt Tags über 32 Zeichen ab statt sie zu stutzen", () => {
    expect(normalizeTaskTags(["a".repeat(33)])).toEqual({ ok: false, error: "tag_too_long" });
  });

  it("lehnt mehr als 20 Tags ab", () => {
    const input = Array.from({ length: 21 }, (_, i) => `t${i}`);
    expect(normalizeTaskTags(input)).toEqual({ ok: false, error: "tag_limit" });
  });
});

describe("collectDistinctTaskTags", () => {
  it("liefert 21 eindeutige Mandanten-Tags ohne 20er-Limit", () => {
    const input = Array.from({ length: 21 }, (_, i) => `t${i}`);
    expect(collectDistinctTaskTags(input)).toEqual(input);
  });

  it("überspringt Tags über 32 Zeichen und behält den Rest", () => {
    expect(collectDistinctTaskTags(["ok", "a".repeat(33), "auch"])).toEqual(["ok", "auch"]);
  });
});
