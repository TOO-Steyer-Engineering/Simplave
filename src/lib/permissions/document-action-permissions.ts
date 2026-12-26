/**
 * D39: Document Action Permission Guards
 * Typed permission decisions for mail execution, template lifecycle, and rendering actions.
 * Client-safe: no server imports.
 */

export type ApprovalDecision = {
  allowed: boolean;
  requiredPermission: string;
  reason: string | null;
};

export type PermissionSet = {
  financeRead: boolean;
  financeWrite: boolean;
  financeManage: boolean;
  templatesManage: boolean;
  templatesUse: boolean;
};

export function checkMailQueuePermission(perms: PermissionSet, handoffReady: boolean): ApprovalDecision {
  const hasPermission = perms.financeWrite;
  return {
    allowed: hasPermission && handoffReady,
    requiredPermission: "finance.write",
    reason: !hasPermission ? "insufficient_permission" : !handoffReady ? "handoff_not_ready" : null,
  };
}

export function checkMailCancelPermission(perms: PermissionSet, isCancellable: boolean): ApprovalDecision {
  return {
    allowed: perms.financeWrite && isCancellable,
    requiredPermission: "finance.write",
    reason: !perms.financeWrite ? "insufficient_permission" : !isCancellable ? "not_cancellable" : null,
  };
}

export function checkMailRetryPermission(perms: PermissionSet, canRetry: boolean): ApprovalDecision {
  return {
    allowed: perms.financeWrite && canRetry,
    requiredPermission: "finance.write",
    reason: !perms.financeWrite ? "insufficient_permission" : !canRetry ? "retry_not_available" : null,
  };
}

export function checkMailResendPermission(perms: PermissionSet, canResend: boolean): ApprovalDecision {
  return {
    allowed: perms.financeManage && canResend,
    requiredPermission: "finance.manage",
    reason: !perms.financeManage ? "insufficient_permission" : !canResend ? "resend_not_available" : null,
  };
}

export function checkTemplateActivatePermission(perms: PermissionSet, readinessReady: boolean): ApprovalDecision {
  return {
    allowed: perms.templatesManage && readinessReady,
    requiredPermission: "templates.manage",
    reason: !perms.templatesManage ? "insufficient_permission" : !readinessReady ? "readiness_check_failed" : null,
  };
}

export function checkTemplateArchivePermission(perms: PermissionSet): ApprovalDecision {
  return {
    allowed: perms.templatesManage,
    requiredPermission: "templates.manage",
    reason: !perms.templatesManage ? "insufficient_permission" : null,
  };
}

export function checkPrintOverridePermission(perms: PermissionSet, hasOnlyWarnings: boolean): ApprovalDecision {
  return {
    allowed: perms.financeWrite && hasOnlyWarnings,
    requiredPermission: "finance.write",
    reason: !perms.financeWrite ? "insufficient_permission" : !hasOnlyWarnings ? "has_blockers" : null,
  };
}

export type DocumentApprovalStatus = "pending" | "approved" | "rejected" | "not_required";

export type DocumentApprovalInput = {
  documentType: string;
  currentStatus: string;
  requiresApproval: boolean;
  approvalStatus: DocumentApprovalStatus;
};

export function checkDocumentFinalizePermission(
  perms: PermissionSet,
  input: DocumentApprovalInput
): ApprovalDecision {
  if (!perms.financeWrite) {
    return { allowed: false, requiredPermission: "finance.write", reason: "insufficient_permission" };
  }
  if (input.currentStatus !== "draft") {
    return { allowed: false, requiredPermission: "finance.write", reason: "not_in_draft" };
  }
  if (input.requiresApproval && input.approvalStatus !== "approved" && input.approvalStatus !== "not_required") {
    return { allowed: false, requiredPermission: "finance.write", reason: "approval_pending" };
  }
  return { allowed: true, requiredPermission: "finance.write", reason: null };
}

export function checkDocumentApprovePermission(perms: PermissionSet, isPending: boolean): ApprovalDecision {
  return {
    allowed: perms.financeManage && isPending,
    requiredPermission: "finance.manage",
    reason: !perms.financeManage ? "insufficient_permission" : !isPending ? "not_pending" : null,
  };
}

export function checkDocumentRejectPermission(perms: PermissionSet, isPending: boolean): ApprovalDecision {
  return {
    allowed: perms.financeManage && isPending,
    requiredPermission: "finance.manage",
    reason: !perms.financeManage ? "insufficient_permission" : !isPending ? "not_pending" : null,
  };
}

export type ComplianceClassification = "standard" | "legally_binding" | "retention_required" | "confidential";

export function classifyDocumentCompliance(documentType: string): ComplianceClassification {
  switch (documentType) {
    case "hr_contract":
      return "legally_binding";
    case "invoice":
    case "credit_note":
    case "dunning":
      return "retention_required";
    case "hr_letter":
      return "confidential";
    default:
      return "standard";
  }
}

export function getRetentionYears(classification: ComplianceClassification): number | null {
  switch (classification) {
    case "legally_binding":
      return 10;
    case "retention_required":
      return 10;
    case "confidential":
      return 3;
    default:
      return null;
  }
}
