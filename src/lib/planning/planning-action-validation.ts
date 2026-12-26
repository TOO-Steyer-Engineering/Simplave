/**
 * PLCA1 P1 closeout: structured validation results for planning server actions (serializable over Server Actions).
 */

export const PLANNING_VALIDATION_CODES = {
 COST_CENTER_REQUIRED: "COST_CENTER_REQUIRED",
 RANGE_OVERLAP: "RANGE_OVERLAP",
 RANGE_INVALID: "RANGE_INVALID",
} as const;

export type PlanningCostCenterValidationIssue = {
 code: typeof PLANNING_VALIDATION_CODES.COST_CENTER_REQUIRED;
 field: "cost_center_id";
};

export type PlanningRangeValidationIssue = {
 code: typeof PLANNING_VALIDATION_CODES.RANGE_OVERLAP | typeof PLANNING_VALIDATION_CODES.RANGE_INVALID;
 field: "date_range";
};

/** Validierungsergebnis einer Planungs-Server-Action (serialisierbar über Server Actions). */
export type PlanningValidationIssue = PlanningCostCenterValidationIssue | PlanningRangeValidationIssue;

export const PLANNING_COST_CENTER_REQUIRED_ISSUE: PlanningCostCenterValidationIssue = {
 code: PLANNING_VALIDATION_CODES.COST_CENTER_REQUIRED,
 field: "cost_center_id",
};

export const PLANNING_RANGE_OVERLAP_ISSUE: PlanningRangeValidationIssue = {
 code: PLANNING_VALIDATION_CODES.RANGE_OVERLAP,
 field: "date_range",
};

export const PLANNING_RANGE_INVALID_ISSUE: PlanningRangeValidationIssue = {
 code: PLANNING_VALIDATION_CODES.RANGE_INVALID,
 field: "date_range",
};

/** After project-required rules pass: non-project rows need a cost center. */
export function costCenterRequiredValidationIssue(
 effectiveProjectId: string | null,
 normalizedCostCenterId: string | null
): PlanningCostCenterValidationIssue | null {
 if (!effectiveProjectId && !normalizedCostCenterId) {
 return PLANNING_COST_CENTER_REQUIRED_ISSUE;
 }
 return null;
}

export type PlanningUpsertSystemResult = { ok: true; id?: string } | { ok: false; validation: PlanningValidationIssue };

export type PlanningBulkSnapshotRow = {
 work_date: string;
 type_id: string | null;
 type_kind: string | null;
 system_type_id: string | null;
 custom_type_id: string | null;
 project_id: string | null;
 note: string | null;
 cost_center_id: string | null;
 planned_hours: number | null;
};

export type PlanningBulkUpsertData = {
 fromISO: string;
 toISO: string;
 before: PlanningBulkSnapshotRow[];
};

export type PlanningUpsertSystemBulkResult =
 | { ok: true; data: PlanningBulkUpsertData }
 | { ok: false; validation: PlanningCostCenterValidationIssue };

export function isPlanningUpsertSystemFailure(r: PlanningUpsertSystemResult): r is { ok: false; validation: PlanningCostCenterValidationIssue } {
 return r.ok === false;
}

export function isPlanningBulkUpsertFailure(r: PlanningUpsertSystemBulkResult): r is { ok: false; validation: PlanningCostCenterValidationIssue } {
 return r.ok === false;
}
