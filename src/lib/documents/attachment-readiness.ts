/**
 * P42e: Attachment readiness evaluation for status transitions.
 * Pure library logic – no coupling to Server Actions.
 * P42f will consume these utilities for stage guards.
 */

import type { AttachmentViewModel } from "./attachment-types";
import type {
  AttachmentReadinessIssue,
  AttachmentRequirementViolationCode,
  AttachmentCategoryCode,
  AttachmentRequirementCode,
} from "./attachment-category-types";
import { getAttachmentRuleSet } from "./attachment-category-rules";
import { groupAttachmentsByCategory } from "./attachment-requirements";

export type AttachmentReadinessResult = {
  ready: boolean;
  issues: AttachmentReadinessIssue[];
};

export function evaluateAttachmentReadinessForDocument(
  documentType: string,
  attachments: AttachmentViewModel[]
): AttachmentReadinessResult {
  const ruleSet = getAttachmentRuleSet(documentType);
  const groups = groupAttachmentsByCategory(attachments);
  const issues: AttachmentReadinessIssue[] = [];

  for (const att of attachments) {
    if (att.category && !ruleSet.allowedCategories.includes(att.category)) {
      issues.push({
        code: "invalid_category_assignment",
        requirementCode: null,
        category: att.category,
        messageKey: "attachmentReadiness.invalidCategoryAssignment",
      });
    }
  }

  for (const req of ruleSet.requirements) {
    const count = (groups[req.category] ?? []).length;
    if (req.cardinality === "exactly_one") {
      if (count > 1) {
        issues.push({
          code: "duplicate_singleton_attachment",
          requirementCode: req.code,
          category: req.category,
          messageKey: "attachmentReadiness.duplicateSingleton",
        });
      }
    }
  }

  return { ready: issues.length === 0, issues };
}

export function getAttachmentBlockingIssuesForTargetStatus(
  documentType: string,
  currentStatus: string,
  targetStatus: string,
  attachments: AttachmentViewModel[]
): AttachmentReadinessIssue[] {
  const ruleSet = getAttachmentRuleSet(documentType);
  const groups = groupAttachmentsByCategory(attachments);
  const issues: AttachmentReadinessIssue[] = [];

  for (const req of ruleSet.requirements) {
    if (!req.requiredBeforeStatus.includes(targetStatus)) continue;

    const count = (groups[req.category] ?? []).length;

    switch (req.cardinality) {
      case "exactly_one":
        if (count === 0) {
          issues.push(missingIssue(req.code, req.category));
        } else if (count > 1) {
          issues.push({
            code: "duplicate_singleton_attachment",
            requirementCode: req.code,
            category: req.category,
            messageKey: "attachmentReadiness.duplicateSingleton",
          });
        }
        break;
      case "at_least_one":
        if (count === 0) {
          issues.push(missingIssue(req.code, req.category));
        }
        break;
    }
  }

  for (const att of attachments) {
    if (att.category && !ruleSet.allowedCategories.includes(att.category)) {
      issues.push({
        code: "invalid_category_assignment",
        requirementCode: null,
        category: att.category,
        messageKey: "attachmentReadiness.invalidCategoryAssignment",
      });
    }
  }

  return issues;
}

function missingIssue(
  reqCode: AttachmentRequirementCode,
  cat: AttachmentCategoryCode
): AttachmentReadinessIssue {
  return {
    code: "missing_required_attachment",
    requirementCode: reqCode,
    category: cat,
    messageKey: "attachmentReadiness.missingRequired",
  };
}
