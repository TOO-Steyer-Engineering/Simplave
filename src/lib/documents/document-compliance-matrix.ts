/**
 * P42g: Compliance matrix aggregation from existing rule engines.
 * Builds a unified matrix from attachment, snapshot, signature, consequence,
 * chain and stage guard readiness results.
 */

import type {
  DocumentComplianceMatrix,
  DocumentComplianceMatrixEntry,
  DocumentComplianceRule,
  DocumentPolicyVisibilityItem,
  ComplianceDomain,
  ComplianceRuleStatus,
} from "./document-compliance-types";
import type { DocumentReadinessContext } from "./document-readiness";
import {
  evaluateAttachmentDomainReadiness,
  evaluateSnapshotDomainReadiness,
  evaluateSignatureDomainReadiness,
  evaluateConsequenceDomainReadiness,
  evaluateChainDomainReadiness,
} from "./document-readiness";
import type { DocumentGuardIssue } from "./document-stage-guard-types";
import { getLegalTargetStatuses } from "./document-stage-guards";
import { getAttachmentRuleSet } from "./attachment-category-rules";
import { getSignatureConfig } from "@/lib/company/document-signature";
import { isSnapshotRequiredForDocumentStatus } from "@/lib/company/document-lifecycle";

function mapGuardIssueToRule(issue: DocumentGuardIssue): DocumentComplianceRule {
  return {
    domain: issue.domain as ComplianceDomain,
    ruleCode: issue.code === "missing_required_attachment" ? "attachment_required"
      : issue.code === "invalid_attachment_category_state" ? "attachment_category_valid"
      : issue.code === "duplicate_singleton_attachment" ? "attachment_singleton"
      : issue.code === "missing_required_snapshot" ? "snapshot_required"
      : issue.code === "missing_required_signature" ? "signature_required"
      : issue.code === "immutable_status_transition" ? "transition_immutable"
      : "transition_legal",
    status: issue.severity === "error" ? "violated" : "warning",
    severity: issue.severity,
    sourceKind: issue.domain === "attachment" ? "attachment_requirement"
      : issue.domain === "snapshot" ? "snapshot_rule"
      : issue.domain === "signature" ? "signature_config"
      : issue.domain === "consequence" ? "consequence_rule"
      : issue.domain === "chain" ? "chain_rule"
      : "stage_transition_rule",
    labelKey: issue.messageKey,
    descriptionKey: issue.messageKey,
    details: issue.metadata,
  };
}

function buildDomainEntry(
  domain: ComplianceDomain,
  issues: DocumentGuardIssue[]
): DocumentComplianceMatrixEntry {
  const rules = issues.map(mapGuardIssueToRule);

  if (rules.length === 0) {
    return { domain, rules: [], domainReady: true };
  }

  const hasError = rules.some((r) => r.status === "violated");
  return { domain, rules, domainReady: !hasError };
}

export function buildDocumentComplianceMatrix(
  ctx: DocumentReadinessContext
): DocumentComplianceMatrix {
  const attachment = evaluateAttachmentDomainReadiness(ctx);
  const snapshot = evaluateSnapshotDomainReadiness(ctx);
  const signature = evaluateSignatureDomainReadiness(ctx);
  const consequence = evaluateConsequenceDomainReadiness(ctx);
  const chain = evaluateChainDomainReadiness(ctx);

  const allIssues: DocumentGuardIssue[] = [
    ...attachment.issues,
    ...snapshot.issues,
    ...signature.issues,
    ...consequence.issues,
    ...chain.issues,
  ];

  const legalTargets = getLegalTargetStatuses(ctx.documentType, ctx.currentStatus);
  if (ctx.targetStatus && !legalTargets.includes(ctx.targetStatus)) {
    allIssues.push({
      code: legalTargets.length === 0 ? "immutable_status_transition" : "illegal_status_transition",
      domain: "transition",
      severity: "error",
      messageKey: legalTargets.length === 0
        ? "documentStageGuards.immutableTransition"
        : "documentStageGuards.illegalTransition",
      metadata: { currentStatus: ctx.currentStatus, targetStatus: ctx.targetStatus },
    });
  }

  const domains: ComplianceDomain[] = [
    "attachment", "snapshot", "signature", "consequence", "chain", "stage_guard",
  ];

  const entries: DocumentComplianceMatrixEntry[] = domains.map((d) => {
    const remappedIssues: DocumentGuardIssue[] = allIssues
      .map((i) => ({
        ...i,
        domain: (i.domain === "transition" ? "stage_guard" : i.domain) as DocumentGuardIssue["domain"],
      }))
      .filter((i) => i.domain === d);
    return buildDomainEntry(d, remappedIssues);
  });

  const violationCount = allIssues.filter((i) => i.severity === "error").length;
  const warningCount = allIssues.filter((i) => i.severity === "warning").length;

  return {
    documentType: ctx.documentType,
    currentStatus: ctx.currentStatus,
    targetStatus: ctx.targetStatus || null,
    entries,
    overallReady: violationCount === 0,
    violationCount,
    warningCount,
  };
}

export function buildDocumentPolicyVisibility(
  documentType: string,
  currentStatus: string
): DocumentPolicyVisibilityItem[] {
  const items: DocumentPolicyVisibilityItem[] = [];
  const ruleSet = getAttachmentRuleSet(documentType);
  const sigConfig = getSignatureConfig(documentType);

  for (const req of ruleSet.requirements) {
    items.push({
      domain: "attachment",
      ruleCode: "attachment_required",
      labelKey: req.labelKey,
      descriptionKey: req.labelKey,
      applies: true,
      statusLabelKey: "complianceRules.status.pending",
    });
  }

  if (ruleSet.allowedCategories.length > 0) {
    items.push({
      domain: "attachment",
      ruleCode: "attachment_category_valid",
      labelKey: "complianceRules.attachmentCategoryValid",
      descriptionKey: "complianceRules.attachmentCategoryValidDesc",
      applies: true,
      statusLabelKey: "complianceRules.status.active",
    });
  }

  const targetStage = currentStatus as Parameters<typeof isSnapshotRequiredForDocumentStatus>[0];
  items.push({
    domain: "snapshot",
    ruleCode: "snapshot_required",
    labelKey: "complianceRules.snapshotRequired",
    descriptionKey: "complianceRules.snapshotRequiredDesc",
    applies: isSnapshotRequiredForDocumentStatus(targetStage),
    statusLabelKey: isSnapshotRequiredForDocumentStatus(targetStage)
      ? "complianceRules.status.active"
      : "complianceRules.status.notApplicable",
  });

  items.push({
    domain: "signature",
    ruleCode: "signature_required",
    labelKey: "complianceRules.signatureRequired",
    descriptionKey: "complianceRules.signatureRequiredDesc",
    applies: sigConfig.requirement === "required",
    statusLabelKey: sigConfig.requirement === "not_applicable"
      ? "complianceRules.status.notApplicable"
      : "complianceRules.status.active",
  });

  const legalTargets = getLegalTargetStatuses(documentType, currentStatus);
  items.push({
    domain: "stage_guard",
    ruleCode: "transition_legal",
    labelKey: "complianceRules.transitionLegal",
    descriptionKey: "complianceRules.transitionLegalDesc",
    applies: true,
    statusLabelKey: legalTargets.length > 0
      ? "complianceRules.status.active"
      : "complianceRules.status.locked",
  });

  return items;
}

export function summarizeDocumentComplianceMatrix(
  matrix: DocumentComplianceMatrix
): { satisfied: number; violated: number; warnings: number; notApplicable: number } {
  let satisfied = 0;
  let violated = 0;
  let warnings = 0;
  let notApplicable = 0;

  for (const entry of matrix.entries) {
    if (entry.rules.length === 0) {
      satisfied++;
    } else {
      for (const rule of entry.rules) {
        switch (rule.status) {
          case "satisfied": satisfied++; break;
          case "violated": violated++; break;
          case "warning": warnings++; break;
          case "not_applicable": notApplicable++; break;
        }
      }
    }
  }

  return { satisfied, violated, warnings, notApplicable };
}
