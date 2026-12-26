/**
 * A8 — Governance states for organizational presets (derived + explicit flags).
 * No automatic deletion; archive candidates are explicit governance marks.
 */

/** Days without apply after creation before we surface “rarely used” (informational only). */
export const FINANCE_STEERING_GOVERNANCE_RARE_USE_DAYS = 120;

export type FinanceSteeringOrgPresetGovernanceUiState =
  | "archived"
  | "archive_candidate"
  | "recommended_active"
  | "recommended_unused"
  | "active"
  | "rarely_used_hint";

export type FinanceSteeringOrgPresetGovernanceInput = {
  isArchived: boolean;
  isRecommended: boolean;
  isArchiveCandidate: boolean;
  usageApplyCount: number;
  usageLastAppliedAt: string | null;
  createdAtIso: string;
  nowMs: number;
};

function daysBetween(fromMs: number, toMs: number): number {
  return Math.floor((toMs - fromMs) / (24 * 60 * 60 * 1000));
}

/**
 * Single UI state for badges — transparent rules, no ML.
 */
export function deriveFinanceSteeringOrgPresetGovernanceState(
  input: FinanceSteeringOrgPresetGovernanceInput
): FinanceSteeringOrgPresetGovernanceUiState {
  if (input.isArchived) return "archived";
  if (input.isArchiveCandidate) return "archive_candidate";
  if (input.isRecommended) {
    if (input.usageApplyCount > 0) return "recommended_active";
    return "recommended_unused";
  }
  const createdMs = Date.parse(input.createdAtIso);
  if (
    Number.isFinite(createdMs) &&
    input.usageApplyCount === 0 &&
    !input.usageLastAppliedAt &&
    daysBetween(createdMs, input.nowMs) >= FINANCE_STEERING_GOVERNANCE_RARE_USE_DAYS
  ) {
    return "rarely_used_hint";
  }
  return "active";
}
