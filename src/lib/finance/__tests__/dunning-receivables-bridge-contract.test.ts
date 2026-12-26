import { describe, expect, it } from "vitest";
import {
  DUNNING_RECEIVABLES_BRIDGE_PHASE,
  type BridgeDecision,
  type BridgeModel,
} from "@/lib/finance/dunning-receivables-bridge-contract";

describe("dunning-receivables-bridge-contract", () => {
  it("exports bridge phase constant (mapping table / read path)", () => {
    expect(DUNNING_RECEIVABLES_BRIDGE_PHASE).toBe("phase1_mapping_table");
  });

  it("BridgeModel / BridgeDecision unions are stable contract surface", () => {
    const models: BridgeModel[] = [
      "mapping_table",
      "optional_fk_field",
      "read_bridge_after_mapping",
      "one_way_consolidation",
      "status_quo",
    ];
    const decisions: BridgeDecision[] = [
      "mapping_or_fk_decision_pending",
      "anchor_defined",
      "read_only_display_allowed_after_anchor",
      "prefill_only_with_proven_link",
      "consolidation_deferred",
      "heuristic_invoice_number_forbidden_without_uniqueness_proof",
    ];
    expect(models).toHaveLength(5);
    expect(decisions).toHaveLength(6);
  });
});
