import { describe, expect, it } from "vitest";

import { diagTokenMatches, generateDiagToken, hashDiagToken } from "@/lib/monitoring/diag-token";

describe("Diagnose-Token", () => {
  it("speichert nur den Hash und erkennt das Token wieder", () => {
    const { token, hash } = generateDiagToken();
    expect(token).toMatch(/^sdiag_[A-Za-z0-9_-]{40,}$/);
    expect(hash).toBe(hashDiagToken(token));
    expect(hash).not.toContain(token);
    expect(diagTokenMatches(`Bearer ${token}`, hash)).toBe(true);
  });

  it("lehnt falsche, fehlende und nicht eingerichtete Tokens ab", () => {
    const { token, hash } = generateDiagToken();
    expect(diagTokenMatches(`Bearer ${token}x`, hash)).toBe(false);
    expect(diagTokenMatches(null, hash)).toBe(false);
    expect(diagTokenMatches(`Bearer ${token}`, null)).toBe(false);
    expect(diagTokenMatches(token, hash)).toBe(false);
  });
});
