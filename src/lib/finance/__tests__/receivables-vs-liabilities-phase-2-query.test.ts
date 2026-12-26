import { describe, expect, it } from "vitest";
import {
  parseReceivablesVsLiabilitiesPhase2Query,
  serializeReceivablesVsLiabilitiesPhase2Query,
} from "../receivables-vs-liabilities-phase-2-query";

describe("receivables-vs-liabilities-phase-2-query", () => {
  it("round-trips asOf and domain-specific filters", () => {
    const q = parseReceivablesVsLiabilitiesPhase2Query({
      asOf: "2026-03-15",
      procFrom: "2026-03-01",
      procTo: "2026-03-31",
      customer: "00000000-0000-4000-8000-000000000001",
      vendorId: "00000000-0000-4000-8000-000000000002",
      legalEntityId: "00000000-0000-4000-8000-000000000003",
      apStatus: "open",
    });
    const sp = serializeReceivablesVsLiabilitiesPhase2Query(q);
    const q2 = parseReceivablesVsLiabilitiesPhase2Query(Object.fromEntries(sp.entries()));
    expect(q2.asOf).toBe("2026-03-15");
    expect(q2.processFrom).toBe("2026-03-01");
    expect(q2.processTo).toBe("2026-03-31");
    expect(q2.customerId).toBe("00000000-0000-4000-8000-000000000001");
    expect(q2.vendorId).toBe("00000000-0000-4000-8000-000000000002");
    expect(q2.legalEntityId).toBe("00000000-0000-4000-8000-000000000003");
    expect(q2.apStatus).toBe("open");
  });
});
