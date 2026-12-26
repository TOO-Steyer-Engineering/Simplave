import { describe, expect, it } from "vitest";
import {
  buildFinanceSteeringWorkflowKey,
  financeSteeringWorkflowStatusIsTerminal,
} from "../finance-steering-workflow";

describe("finance-steering-workflow (A11b)", () => {
  it("builds stable composite keys", () => {
    expect(buildFinanceSteeringWorkflowKey("r1", "ck")).toBe("r1\u0000ck");
  });

  it("detects terminal workflow statuses", () => {
    expect(financeSteeringWorkflowStatusIsTerminal(null)).toBe(false);
    expect(financeSteeringWorkflowStatusIsTerminal(undefined)).toBe(false);
    expect(financeSteeringWorkflowStatusIsTerminal("acknowledged")).toBe(false);
    expect(financeSteeringWorkflowStatusIsTerminal("completed")).toBe(true);
    expect(financeSteeringWorkflowStatusIsTerminal("dismissed")).toBe(true);
  });
});
