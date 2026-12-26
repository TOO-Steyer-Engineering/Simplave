import { describe, expect, it } from "vitest";

import { normalizeSubject } from "./ingest.js";

describe("normalizeSubject", () => {
  it("strips reply/forward prefixes (de/en, stacked)", () => {
    expect(normalizeSubject("Re: Angebot AN-123")).toBe("angebot an-123");
    expect(normalizeSubject("AW: Re: Angebot AN-123")).toBe("angebot an-123");
    expect(normalizeSubject("WG: Fwd: FW: Projektstatus")).toBe("projektstatus");
    expect(normalizeSubject("RE[2]: Ticket 42")).toBe("ticket 42");
  });

  it("keeps normal subjects intact (lowercased/trimmed)", () => {
    expect(normalizeSubject("  Rechnung INV-2026-000042  ")).toBe("rechnung inv-2026-000042");
    expect(normalizeSubject("Regarding the offer")).toBe("regarding the offer");
  });
});
