import { describe, expect, it } from "vitest";

import { incrementNumber, matchSequenceCounter } from "../continue-number";

describe("Nummern nach Handeingabe fortführen", () => {
  it("zählt die letzte Zifferngruppe hoch und behält die Breite", () => {
    expect(incrementNumber("AB-2026-0105")).toBe("AB-2026-0106");
    expect(incrementNumber("Conf-261104-11")).toBe("Conf-261104-12");
    expect(incrementNumber("ORD-2026-00099")).toBe("ORD-2026-00100");
    expect(incrementNumber("RE-999")).toBe("RE-1000");
    expect(incrementNumber("ohne Zahl")).toBeNull();
  });

  it("erkennt Nummern im Format des Nummernkreises", () => {
    const seq = { format_prefix: "AUF-", format_infix: "{YYYY}-" };
    const now = new Date("2026-11-04T10:00:00Z");
    expect(matchSequenceCounter("AUF-2026-00010", seq, now)).toBe(10);
    expect(matchSequenceCounter("AUF-2025-00010", seq, now)).toBeNull();
    expect(matchSequenceCounter("Conf-261104-11", seq, now)).toBeNull();
  });
});
