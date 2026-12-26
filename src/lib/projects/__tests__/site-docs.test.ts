import { describe, expect, it } from "vitest";
import { draftFromChronology, measureTitleFromEntry } from "@/lib/projects/site-docs";

describe("site docs drafts", () => {
  it("baut Text aus der Tageschronologie", () => {
    expect(
      draftFromChronology([
        { occurredAt: "2026-10-08T08:15:00.000Z", text: "Lieferung" },
        { occurredAt: "2026-10-08T09:00:00.000Z", text: "  " },
        { occurredAt: "2026-10-08T10:00:00.000Z", text: "Besprechung" },
      ]),
    ).toBe("08:15 Lieferung\n10:00 Besprechung");
  });

  it("kürzt den Maßnahmentitel auf die erste Zeile", () => {
    expect(measureTitleFromEntry("  \nTür klemmt\nFoto")).toBe("Tür klemmt");
    expect(measureTitleFromEntry("")).toBe("Maßnahme");
  });
});
