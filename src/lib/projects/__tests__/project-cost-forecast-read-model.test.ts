import { describe, expect, it } from "vitest";
import { resolveActiveScenarioIdForForecast } from "../project-cost-forecast-read-model";

describe("resolveActiveScenarioIdForForecast", () => {
  const idA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const idB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const scenarios = [{ id: idA }, { id: idB }];

  it("nutzt die angefragte ID wenn sie in der Liste ist", () => {
    expect(resolveActiveScenarioIdForForecast(idB, idA, scenarios)).toBe(idB);
  });

  it("fällt auf Default zurück wenn Anfrage fehlt oder ungültig", () => {
    expect(resolveActiveScenarioIdForForecast(undefined, idA, scenarios)).toBe(idA);
    expect(resolveActiveScenarioIdForForecast("not-a-uuid", idA, scenarios)).toBe(idA);
  });

  it("fällt auf null zurück wenn keine Szenarien und kein Default", () => {
    expect(resolveActiveScenarioIdForForecast(undefined, null, [])).toBeNull();
  });
});
