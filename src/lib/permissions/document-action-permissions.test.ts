import { describe, it, expect } from "vitest";
import {
  checkMailQueuePermission,
  checkMailCancelPermission,
  checkMailRetryPermission,
  checkMailResendPermission,
  checkTemplateActivatePermission,
  checkTemplateArchivePermission,
  checkPrintOverridePermission,
  checkDocumentFinalizePermission,
  checkDocumentApprovePermission,
  checkDocumentRejectPermission,
  classifyDocumentCompliance,
  getRetentionYears,
  type PermissionSet,
} from "./document-action-permissions";

const fullPerms: PermissionSet = {
  financeRead: true, financeWrite: true, financeManage: true,
  templatesManage: true, templatesUse: true,
};
const readOnly: PermissionSet = {
  financeRead: true, financeWrite: false, financeManage: false,
  templatesManage: false, templatesUse: true,
};

describe("checkMailQueuePermission", () => {
  it("allows with write + handoff ready", () => {
    expect(checkMailQueuePermission(fullPerms, true).allowed).toBe(true);
  });
  it("blocks without write", () => {
    const d = checkMailQueuePermission(readOnly, true);
    expect(d.allowed).toBe(false);
    expect(d.reason).toBe("insufficient_permission");
  });
  it("blocks when handoff not ready", () => {
    const d = checkMailQueuePermission(fullPerms, false);
    expect(d.allowed).toBe(false);
    expect(d.reason).toBe("handoff_not_ready");
  });
});

describe("checkMailCancelPermission", () => {
  it("allows with write + cancellable", () => {
    expect(checkMailCancelPermission(fullPerms, true).allowed).toBe(true);
  });
  it("blocks when not cancellable", () => {
    expect(checkMailCancelPermission(fullPerms, false).reason).toBe("not_cancellable");
  });
});

describe("checkMailRetryPermission", () => {
  it("allows with write + retry available", () => {
    expect(checkMailRetryPermission(fullPerms, true).allowed).toBe(true);
  });
  it("blocks without write", () => {
    expect(checkMailRetryPermission(readOnly, true).allowed).toBe(false);
  });
});

describe("checkMailResendPermission", () => {
  it("requires manage", () => {
    expect(checkMailResendPermission(fullPerms, true).allowed).toBe(true);
  });
  it("blocks with only write", () => {
    const writeOnly: PermissionSet = { ...readOnly, financeWrite: true };
    expect(checkMailResendPermission(writeOnly, true).allowed).toBe(false);
  });
});

describe("checkTemplateActivatePermission", () => {
  it("allows with manage + readiness", () => {
    expect(checkTemplateActivatePermission(fullPerms, true).allowed).toBe(true);
  });
  it("blocks without readiness", () => {
    expect(checkTemplateActivatePermission(fullPerms, false).reason).toBe("readiness_check_failed");
  });
});

describe("checkTemplateArchivePermission", () => {
  it("allows with manage", () => {
    expect(checkTemplateArchivePermission(fullPerms).allowed).toBe(true);
  });
  it("blocks without manage", () => {
    expect(checkTemplateArchivePermission(readOnly).allowed).toBe(false);
  });
});

describe("checkPrintOverridePermission", () => {
  it("allows with write + only warnings", () => {
    expect(checkPrintOverridePermission(fullPerms, true).allowed).toBe(true);
  });
  it("blocks when has blockers", () => {
    expect(checkPrintOverridePermission(fullPerms, false).reason).toBe("has_blockers");
  });
});

describe("checkDocumentFinalizePermission", () => {
  it("allows finalize for draft with no approval required", () => {
    const result = checkDocumentFinalizePermission(fullPerms, {
      documentType: "invoice", currentStatus: "draft",
      requiresApproval: false, approvalStatus: "not_required",
    });
    expect(result.allowed).toBe(true);
  });
  it("blocks if not in draft", () => {
    const result = checkDocumentFinalizePermission(fullPerms, {
      documentType: "invoice", currentStatus: "sent",
      requiresApproval: false, approvalStatus: "not_required",
    });
    expect(result.reason).toBe("not_in_draft");
  });
  it("blocks if approval is pending", () => {
    const result = checkDocumentFinalizePermission(fullPerms, {
      documentType: "invoice", currentStatus: "draft",
      requiresApproval: true, approvalStatus: "pending",
    });
    expect(result.reason).toBe("approval_pending");
  });
  it("allows if approved", () => {
    const result = checkDocumentFinalizePermission(fullPerms, {
      documentType: "invoice", currentStatus: "draft",
      requiresApproval: true, approvalStatus: "approved",
    });
    expect(result.allowed).toBe(true);
  });
});

describe("checkDocumentApprovePermission", () => {
  it("allows with manage + pending", () => {
    expect(checkDocumentApprovePermission(fullPerms, true).allowed).toBe(true);
  });
  it("blocks without manage", () => {
    expect(checkDocumentApprovePermission(readOnly, true).allowed).toBe(false);
  });
  it("blocks if not pending", () => {
    expect(checkDocumentApprovePermission(fullPerms, false).reason).toBe("not_pending");
  });
});

describe("checkDocumentRejectPermission", () => {
  it("allows with manage + pending", () => {
    expect(checkDocumentRejectPermission(fullPerms, true).allowed).toBe(true);
  });
  it("blocks without manage", () => {
    expect(checkDocumentRejectPermission(readOnly, true).allowed).toBe(false);
  });
});

describe("classifyDocumentCompliance", () => {
  it("classifies hr_contract as legally_binding", () => {
    expect(classifyDocumentCompliance("hr_contract")).toBe("legally_binding");
  });
  it("classifies invoice as retention_required", () => {
    expect(classifyDocumentCompliance("invoice")).toBe("retention_required");
  });
  it("classifies hr_letter as confidential", () => {
    expect(classifyDocumentCompliance("hr_letter")).toBe("confidential");
  });
  it("classifies offer as standard", () => {
    expect(classifyDocumentCompliance("offer")).toBe("standard");
  });
  it("classifies proforma_invoice as standard", () => {
    expect(classifyDocumentCompliance("proforma_invoice")).toBe("standard");
  });
  it("classifies receipt as standard", () => {
    expect(classifyDocumentCompliance("receipt")).toBe("standard");
  });
  it("classifies expense_receipt as standard", () => {
    expect(classifyDocumentCompliance("expense_receipt")).toBe("standard");
  });

  it("classifies payment_confirmation as standard", () => {
    expect(classifyDocumentCompliance("payment_confirmation")).toBe("standard");
  });
});

describe("getRetentionYears", () => {
  it("returns 10 for legally_binding", () => {
    expect(getRetentionYears("legally_binding")).toBe(10);
  });
  it("returns 10 for retention_required", () => {
    expect(getRetentionYears("retention_required")).toBe(10);
  });
  it("returns 3 for confidential", () => {
    expect(getRetentionYears("confidential")).toBe(3);
  });
  it("returns null for standard", () => {
    expect(getRetentionYears("standard")).toBeNull();
  });
});
