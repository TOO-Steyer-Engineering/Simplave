import { describe, expect, it } from "vitest";
import { interpolateMessage } from "../interpolate";

describe("interpolateMessage", () => {
  it("replaces double-brace placeholders", () => {
    expect(
      interpolateMessage("Bestand per {{asOf}} · Bewegung: {{movementFrom}}–{{movementTo}}", {
        asOf: "2026-07-16",
        movementFrom: "2026-04-17",
        movementTo: "2026-07-16",
      }),
    ).toBe("Bestand per 2026-07-16 · Bewegung: 2026-04-17–2026-07-16");
  });

  it("replaces single-brace placeholders", () => {
    expect(interpolateMessage("{count} überfällig", { count: 3 })).toBe("3 überfällig");
  });
});
