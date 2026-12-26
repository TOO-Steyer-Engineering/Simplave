import { describe, expect, it } from "vitest";
import { statusKeyFromLabel } from "../tenant-task-status-key";

describe("statusKeyFromLabel", () => {
  it("normalisiert Umlaut, Leerzeichen und Grossbuchstaben", () => {
    expect(statusKeyFromLabel("Zurückgestellt", [])).toBe("zurueckgestellt");
    expect(statusKeyFromLabel("Wartet auf Antwort", [])).toBe("wartet_auf_antwort");
    expect(statusKeyFromLabel("Straße frei", [])).toBe("strasse_frei");
  });

  it("faellt auf status zurueck, wenn nichts alphanumerisches uebrig bleibt", () => {
    expect(statusKeyFromLabel("!!!", [])).toBe("status");
    expect(statusKeyFromLabel("   ", [])).toBe("status");
  });

  it("haengt _2 _3 an bei Kollision und bleibt bei 40 Zeichen", () => {
    expect(statusKeyFromLabel("Offen", ["open", "offen"])).toBe("offen_2");
    expect(statusKeyFromLabel("Offen", ["offen", "offen_2"])).toBe("offen_3");
    const long = "A".repeat(80);
    expect(statusKeyFromLabel(long, []).length).toBeLessThanOrEqual(40);
  });

  it("beginnt mit einem Buchstaben", () => {
    expect(statusKeyFromLabel("123abc", [])).toBe("status_123abc");
  });
});
