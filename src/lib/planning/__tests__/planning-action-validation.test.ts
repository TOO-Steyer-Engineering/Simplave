import { describe, expect, it } from "vitest";
import {
 PLANNING_COST_CENTER_REQUIRED_ISSUE,
 PLANNING_VALIDATION_CODES,
 costCenterRequiredValidationIssue,
 isPlanningBulkUpsertFailure,
 isPlanningUpsertSystemFailure,
} from "../planning-action-validation";

describe("P1C-TEST-01 single-entry validation path (cost center)", () => {
 it("missing cost center when no effective project yields structured COST_CENTER_REQUIRED", () => {
 expect(costCenterRequiredValidationIssue(null, null)).toEqual(PLANNING_COST_CENTER_REQUIRED_ISSUE);
 });
 it("structured issue matches code and field for UI binding", () => {
 const issue = costCenterRequiredValidationIssue(null, null);
 expect(issue?.code).toBe(PLANNING_VALIDATION_CODES.COST_CENTER_REQUIRED);
 expect(issue?.field).toBe("cost_center_id");
 });
});

describe("P1C-TEST-02 bulk validation path (cost center)", () => {
 it("failure shape is discriminable for bulk handlers", () => {
 const failure = { ok: false as const, validation: PLANNING_COST_CENTER_REQUIRED_ISSUE };
 expect(isPlanningBulkUpsertFailure(failure)).toBe(true);
 expect(isPlanningBulkUpsertFailure({ ok: true, data: { fromISO: "a", toISO: "b", before: [] } })).toBe(false);
 });
});

describe("P1C-TEST-03 regression valid non-project entry", () => {
 it("when cost center is set and no project, no validation issue is returned", () => {
 expect(costCenterRequiredValidationIssue(null, "550e8400-e29b-41d4-a716-446655440000")).toBeNull();
 });
 it("when effective project is set, missing cost center is allowed", () => {
 expect(costCenterRequiredValidationIssue("660e8400-e29b-41d4-a716-446655440001", null)).toBeNull();
 });
});

describe("PlanningUpsertSystemResult guards", () => {
 it("isPlanningUpsertSystemFailure narrows union", () => {
 const ok = { ok: true as const };
 const bad = { ok: false as const, validation: PLANNING_COST_CENTER_REQUIRED_ISSUE };
 expect(isPlanningUpsertSystemFailure(ok)).toBe(false);
 expect(isPlanningUpsertSystemFailure(bad)).toBe(true);
 });
});
