/**
 * P42e: Attachment requirement evaluation.
 * Groups attachments by category and evaluates requirement fulfilment.
 */

import type { AttachmentViewModel } from "./attachment-types";
import type {
  AttachmentCategoryCode,
  AttachmentRequirementEvaluation,
  AttachmentRequirementStatus,
} from "./attachment-category-types";
import { getAttachmentRuleSet } from "./attachment-category-rules";

export function groupAttachmentsByCategory(
  attachments: AttachmentViewModel[]
): Record<string, AttachmentViewModel[]> {
  const groups: Record<string, AttachmentViewModel[]> = {};
  for (const a of attachments) {
    const cat = a.category ?? "other";
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(a);
  }
  return groups;
}

export function evaluateRequirements(
  documentType: string,
  attachments: AttachmentViewModel[]
): AttachmentRequirementEvaluation[] {
  const ruleSet = getAttachmentRuleSet(documentType);
  const groups = groupAttachmentsByCategory(attachments);

  return ruleSet.requirements.map((req) => {
    const count = (groups[req.category] ?? []).length;
    let status: AttachmentRequirementStatus;

    switch (req.cardinality) {
      case "exactly_one":
        if (count === 0) status = "missing";
        else if (count === 1) status = "satisfied";
        else status = "excess";
        break;
      case "at_least_one":
        status = count >= 1 ? "satisfied" : "missing";
        break;
      case "optional":
      default:
        status = "not_applicable";
        break;
    }

    return {
      requirementCode: req.code,
      category: req.category,
      cardinality: req.cardinality,
      currentCount: count,
      status,
      labelKey: req.labelKey,
    };
  });
}

export function getMissingRequirements(
  documentType: string,
  attachments: AttachmentViewModel[],
  targetStatus: string
): AttachmentRequirementEvaluation[] {
  const ruleSet = getAttachmentRuleSet(documentType);
  const groups = groupAttachmentsByCategory(attachments);

  return ruleSet.requirements
    .filter((req) => req.requiredBeforeStatus.includes(targetStatus))
    .map((req) => {
      const count = (groups[req.category] ?? []).length;
      let status: AttachmentRequirementStatus;

      switch (req.cardinality) {
        case "exactly_one":
          status = count === 1 ? "satisfied" : count === 0 ? "missing" : "excess";
          break;
        case "at_least_one":
          status = count >= 1 ? "satisfied" : "missing";
          break;
        default:
          status = "not_applicable";
      }

      return {
        requirementCode: req.code,
        category: req.category as AttachmentCategoryCode,
        cardinality: req.cardinality,
        currentCount: count,
        status,
        labelKey: req.labelKey,
      };
    })
    .filter((e) => e.status === "missing" || e.status === "excess");
}

export function areRequirementsSatisfied(
  documentType: string,
  attachments: AttachmentViewModel[],
  targetStatus: string
): boolean {
  return getMissingRequirements(documentType, attachments, targetStatus).length === 0;
}
