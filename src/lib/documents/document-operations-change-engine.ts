/**
 * P43s: Pure helpers for change package validation, release summarization, rollout readiness, activation checks, rollback references, and badges.
 */

import type {
  OperationChangePackage,
  OperationChangePackageItem,
  ReleaseSummaryDto,
  RolloutReadinessDto,
  RollbackReferenceDto,
  ChangeBadge,
} from "./document-operations-change-types";

export function validateOperationChangePackage(
  pkg: OperationChangePackage,
  items: OperationChangePackageItem[]
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!pkg.packageCode?.trim()) errors.push("package_code_required");
  if (!pkg.title?.trim()) errors.push("title_required");
  if (items.length === 0) errors.push("at_least_one_item_required");
  for (const item of items) {
    if (!item.itemDomain?.trim()) errors.push(`item_${item.id}_domain_required`);
    if (!item.intendedChangeType?.trim()) errors.push(`item_${item.id}_change_type_required`);
  }
  return { valid: errors.length === 0, errors };
}

export function summarizeOperationChangePackage(
  items: OperationChangePackageItem[],
  subsystemSummaries: {
    rulesCount?: number;
    profilesCount?: number;
    templatesCount?: number;
    playbooksCount?: number;
    controlsCount?: number;
    optimizationProfilesCount?: number;
  }
): ReleaseSummaryDto {
  const domains = [...new Set(items.map((i) => i.itemDomain))];
  const byDomain: Record<string, number> = {};
  for (const d of domains) {
    byDomain[d] = items.filter((i) => i.itemDomain === d).length;
  }
  return {
    affectedDomains: domains,
    affectedRulesCount: subsystemSummaries.rulesCount ?? byDomain["rules_console"] ?? 0,
    affectedProfilesCount: subsystemSummaries.profilesCount ?? byDomain["service_profile"] ?? 0,
    affectedTemplatesCount: subsystemSummaries.templatesCount ?? byDomain["template"] ?? 0,
    affectedPlaybooksCount: subsystemSummaries.playbooksCount ?? byDomain["playbook_authoring"] ?? 0,
    affectedControlsCount: subsystemSummaries.controlsCount ?? byDomain["control_profile"] ?? 0,
    affectedOptimizationProfilesCount:
      subsystemSummaries.optimizationProfilesCount ?? byDomain["benchmark_profile"] ?? byDomain["optimization_profile"] ?? 0,
    expectedImpact: domains.length > 0 ? `Affects ${domains.join(", ")}` : "No changes",
  };
}

export function computeRolloutReadiness(
  pkg: OperationChangePackage,
  items: OperationChangePackageItem[],
  validation: { valid: boolean; errors: string[] }
): RolloutReadinessDto {
  const blockers: string[] = [];
  const warnings: string[] = [];
  if (!validation.valid) blockers.push(...validation.errors);
  if (pkg.status !== "approved" && pkg.status !== "scheduled") {
    blockers.push("package_must_be_approved_or_scheduled");
  }
  const invalidItems = items.filter((i) => i.validationStatus === "failed");
  if (invalidItems.length > 0) warnings.push(`${invalidItems.length} item(s) have validation issues`);
  const hasWindow = pkg.activationWindow && Object.keys(pkg.activationWindow).length > 0;
  if (!hasWindow && pkg.status === "scheduled") warnings.push("no_activation_window_defined");
  return {
    ready: blockers.length === 0,
    blockers,
    warnings,
  };
}

export function canActivateChangePackage(
  pkg: OperationChangePackage,
  readiness: RolloutReadinessDto
): boolean {
  if (pkg.status !== "scheduled" && pkg.status !== "approved") return false;
  return readiness.ready;
}

export function summarizeRollbackReferences(
  pkg: OperationChangePackage
): RollbackReferenceDto {
  const ref = pkg.rollbackReference as Record<string, unknown>;
  const steps = (ref?.rollbackSteps as string[]) ?? [];
  const notes = (ref?.rollbackNotes as string) ?? "";
  return {
    packageId: pkg.id,
    packageCode: pkg.packageCode,
    rollbackSteps: Array.isArray(steps) ? steps : [],
    rollbackNotes: typeof notes === "string" ? notes : "",
  };
}

export function computeChangeBadge(pkg: OperationChangePackage): ChangeBadge {
  if (pkg.status === "rolled_back") return "rolled_back";
  if (pkg.status === "archived") return "archived";
  if (pkg.status === "active") return "active";
  if (pkg.status === "scheduled") return "scheduled";
  if (pkg.status === "approved") return "approved";
  if (pkg.status === "review") return "pending_review";
  return "draft";
}
