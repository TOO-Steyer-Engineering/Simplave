import { describe, expect, it } from "vitest";
import { holdingTenantsCovered } from "../chat-holding";

describe("holdingTenantsCovered", () => {
  it("passt wenn alle Mitglieder alle Raum-Mandanten haben", () => {
    expect(holdingTenantsCovered([["t1", "t2"], ["t1", "t2"]], ["t1", "t2"])).toBe(true);
  });

  it("scheitert wenn ein Mitglied den extra Mandanten fehlt", () => {
    expect(holdingTenantsCovered([["t1", "t2"], ["t1"]], ["t1", "t2"])).toBe(false);
  });
});
