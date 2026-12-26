import { describe, expect, it } from "vitest";
import {
  parseCentralSteeringQuery,
  serializeCentralSteeringQuery,
} from "../cash-in-vs-cash-out-phase-2-query";

describe("cash-in-vs-cash-out-phase-2-query", () => {
  it("round-trips the same keys as central steering (shareable links)", () => {
    const q = parseCentralSteeringQuery({
      asOf: "2026-03-01",
      procFrom: "2026-03-01",
      procTo: "2026-03-31",
    });
    const back = parseCentralSteeringQuery(Object.fromEntries(serializeCentralSteeringQuery(q).entries()));
    expect(back).toEqual(q);
  });
});
