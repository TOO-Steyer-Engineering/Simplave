/**
 * VPGH-01: Governance-Policy-Modell für Vendor-Payment-Freigaben.
 *
 * Policy-Regeln (fachlich):
 * - SEPA pain.001 Export-Freigabe: Dual-Approval erforderlich (Vier-Augen-Prinzip).
 * - Submission (manuell eingereicht): erfordert vorher freigegebenen Export; Single-Approval.
 * - Dieselbe actor_user_id darf nicht beide Freigabestufen (first/second) für denselben Scope erfüllen.
 * - Erlaubte Rollen: admin, gf, finance mit finance.manage für Approval/Release; finance.write für Submission nach Release.
 *
 * Keine DB-Zugriffe in diesem Modul; reine Policy-Logik auf Basis übergebener Kontextdaten.
 */

/** VPGH: Approval-Stufen für Dual-Approval. */
export const APPROVAL_STAGES = ["first", "second"] as const;
export type ApprovalStage = (typeof APPROVAL_STAGES)[number];

/** VPGH: Freigabe-Bereiche. */
export const APPROVAL_SCOPES = ["export_approval", "submission"] as const;
export type ApprovalScope = (typeof APPROVAL_SCOPES)[number];

/** VPGH: Entscheidung. */
export const APPROVAL_DECISIONS = ["approved", "rejected"] as const;
export type ApprovalDecision = (typeof APPROVAL_DECISIONS)[number];

/** VPGH: Rollen-Codes, die für Governance relevant sind. */
export const GOVERNANCE_ROLE_CODES = ["admin", "gf", "finance_manage", "finance_write", "office"] as const;
export type GovernanceRoleCode = (typeof GOVERNANCE_ROLE_CODES)[number];

export type VendorPaymentGovernanceInput = {
  /** Run-Daten */
  run: {
    id: string;
    tenantId: string;
    status: string;
    bankAccountId: string;
    exportProfileCode: string | null;
    approvalStatus?: string;
    bankSubmissionStatus?: string;
    finalizedAt?: string | null;
  };
  /** Gesamtbetrag des Runs (Summe der Items) */
  totalAmount: number;
  /** Export-Artefakt-Typ, falls SEPA */
  exportArtifactType?: string | null;
  /** Export-Approval-Status, falls SEPA */
  exportApprovalStatus?: string;
  /** Export bereits freigegeben (is_released) */
  exportIsReleased?: boolean;
  /** Tenant-Kontext */
  tenantId: string;
  /** Actor (aktueller Benutzer) */
  actor: {
    userId: string;
    roleCodes: GovernanceRoleCode[];
  };
  /** Bereits erfasste Approvals (aus DB) */
  existingApprovals: Array<{
    approvalScope: ApprovalScope;
    approvalStage: ApprovalStage;
    actorUserId: string;
    decision: ApprovalDecision;
    exportId?: string | null;
  }>;
  /** Export-ID für Export-Approval-Scope */
  exportId?: string | null;
};

export type VendorPaymentGovernancePolicy = {
  /** Benötigt dieser Run/Export Dual-Approval für export_approval? */
  requiresDualApproval: boolean;
  /** Welche Stufe ist aktuell offen (first | second | null wenn komplett) */
  openApprovalStage: ApprovalStage | null;
  /** Erste Freigabe bereits vorhanden */
  hasFirstApproval: boolean;
  /** Zweite Freigabe bereits vorhanden */
  hasSecondApproval: boolean;
  /** Actor hat bereits erste Stufe signiert → darf nicht zweite liefern */
  actorAlreadyApprovedStage: boolean;
  /** Actor darf diese Stufe freigeben */
  actorCanApprove: boolean;
  /** Warum blockiert (i18n-Key) */
  blockReason: string | null;
  /** Warnings (nicht blockierend) */
  warnings: string[];
};

/** VPGH: Schwellwert für Dual-Approval (0 = immer Dual bei SEPA). */
const DUAL_APPROVAL_AMOUNT_THRESHOLD = 0;

/** Prüft, ob Rolle für Export-Approval/Release berechtigt ist. */
function canRoleApproveExport(roleCodes: GovernanceRoleCode[]): boolean {
  return roleCodes.some((r) => r === "admin" || r === "gf" || r === "finance_manage");
}

/** Prüft, ob Rolle für Submission berechtigt ist (nach Release). */
function canRoleSubmit(roleCodes: GovernanceRoleCode[]): boolean {
  return roleCodes.some((r) => r === "admin" || r === "gf" || r === "finance_manage" || r === "finance_write" || r === "office");
}

/**
 * VPGH-01: Ermittelt die Governance-Policy für einen Kontext.
 */
export function getVendorPaymentGovernancePolicy(input: VendorPaymentGovernanceInput): VendorPaymentGovernancePolicy {
  const { run, totalAmount, exportArtifactType, exportApprovalStatus, exportIsReleased, actor, existingApprovals, exportId } = input;

  const isSepaExport = exportArtifactType === "sepa_credit_transfer_pain_001_001_03_prepared";
  const requiresDual = requiresDualApproval({
    run,
    totalAmount,
    exportArtifactType,
    scope: "export_approval",
  });

  const exportApprovals = existingApprovals.filter(
    (a) => a.approvalScope === "export_approval" && (exportId ? a.exportId === exportId : true)
  );
  const hasFirst = exportApprovals.some((a) => a.approvalStage === "first" && a.decision === "approved");
  const hasSecond = exportApprovals.some((a) => a.approvalStage === "second" && a.decision === "approved");
  const firstApproverId = exportApprovals.find((a) => a.approvalStage === "first")?.actorUserId ?? null;
  const actorDidFirst = firstApproverId === actor.userId;

  const warnings: string[] = [];

  if (run.finalizedAt) {
    return {
      requiresDualApproval: requiresDual,
      openApprovalStage: null,
      hasFirstApproval: hasFirst,
      hasSecondApproval: hasSecond,
      actorAlreadyApprovedStage: actorDidFirst && hasFirst,
      actorCanApprove: false,
      blockReason: "vpgm.runFinalized",
      warnings: [],
    };
  }

  if (!isSepaExport || exportApprovalStatus === "rejected") {
    return {
      requiresDualApproval: false,
      openApprovalStage: null,
      hasFirstApproval: false,
      hasSecondApproval: false,
      actorAlreadyApprovedStage: false,
      actorCanApprove: false,
      blockReason: isSepaExport && exportApprovalStatus === "rejected" ? "vpgm.exportRejected" : null,
      warnings: [],
    };
  }

  if (exportApprovalStatus === "approved" && exportIsReleased) {
    return {
      requiresDualApproval: requiresDual,
      openApprovalStage: null,
      hasFirstApproval: hasFirst,
      hasSecondApproval: hasSecond,
      actorAlreadyApprovedStage: actorDidFirst,
      actorCanApprove: false,
      blockReason: null,
      warnings: [],
    };
  }

  if (!canRoleApproveExport(actor.roleCodes)) {
    return {
      requiresDualApproval: requiresDual,
      openApprovalStage: hasSecond ? null : hasFirst ? "second" : "first",
      hasFirstApproval: hasFirst,
      hasSecondApproval: hasSecond,
      actorAlreadyApprovedStage: actorDidFirst,
      actorCanApprove: false,
      blockReason: "vpgm.actorNotAllowedForApproval",
      warnings: [],
    };
  }

  if (requiresDual) {
    if (!hasFirst) {
      const actorCanDoFirst = !actorAlreadyApprovedStage(exportApprovals, "first", actor.userId);
      return {
        requiresDualApproval: true,
        openApprovalStage: "first",
        hasFirstApproval: false,
        hasSecondApproval: false,
        actorAlreadyApprovedStage: false,
        actorCanApprove: actorCanDoFirst,
        blockReason: actorCanDoFirst ? null : "vpgm.actorAlreadyApprovedStage",
        warnings,
      };
    }
    if (!hasSecond) {
      const actorDidFirstStage = firstApproverId === actor.userId;
      const actorCanDoSecond = !actorDidFirstStage;
      return {
        requiresDualApproval: true,
        openApprovalStage: "second",
        hasFirstApproval: true,
        hasSecondApproval: false,
        actorAlreadyApprovedStage: actorDidFirstStage,
        actorCanApprove: actorCanDoSecond,
        blockReason: actorCanDoSecond ? null : "vpgm.secondApproverRequired",
        warnings,
      };
    }
    return {
      requiresDualApproval: true,
      openApprovalStage: null,
      hasFirstApproval: true,
      hasSecondApproval: true,
      actorAlreadyApprovedStage: actorDidFirst,
      actorCanApprove: false,
      blockReason: null,
      warnings,
    };
  }

  if (!hasFirst) {
    return {
      requiresDualApproval: false,
      openApprovalStage: "first",
      hasFirstApproval: false,
      hasSecondApproval: false,
      actorAlreadyApprovedStage: false,
      actorCanApprove: true,
      blockReason: null,
      warnings,
    };
  }

  return {
    requiresDualApproval: false,
    openApprovalStage: null,
    hasFirstApproval: true,
    hasSecondApproval: false,
    actorAlreadyApprovedStage: false,
    actorCanApprove: false,
    blockReason: null,
    warnings,
  };
}

function actorAlreadyApprovedStage(
  approvals: Array<{ approvalStage: ApprovalStage; actorUserId: string }>,
  stage: ApprovalStage,
  actorUserId: string
): boolean {
  return approvals.some((a) => a.approvalStage === stage && a.actorUserId === actorUserId);
}

/**
 * VPGH-01: Prüft, ob Dual-Approval erforderlich ist.
 */
export function requiresDualApproval(input: {
  run: { status: string; exportProfileCode?: string | null };
  totalAmount: number;
  exportArtifactType?: string | null;
  scope: ApprovalScope;
}): boolean {
  const { run, totalAmount, exportArtifactType, scope } = input;
  if (scope === "submission") return false;
  const isSepa = exportArtifactType === "sepa_credit_transfer_pain_001_001_03_prepared";
  if (!isSepa) return false;
  return totalAmount > DUAL_APPROVAL_AMOUNT_THRESHOLD || DUAL_APPROVAL_AMOUNT_THRESHOLD === 0;
}

/**
 * VPGH-01: Prüft, ob Actor den Run freigeben darf.
 */
export function canActorApproveVendorPaymentRun(input: VendorPaymentGovernanceInput): boolean {
  const policy = getVendorPaymentGovernancePolicy(input);
  return policy.actorCanApprove;
}

/**
 * VPGH-01: Prüft, ob Actor den Export freigeben/releasen darf.
 */
export function canActorReleaseVendorPaymentExport(input: VendorPaymentGovernanceInput): boolean {
  return canActorApproveVendorPaymentRun(input);
}

/**
 * VPGH-01: Prüft, ob Actor den Run als submitted markieren darf.
 * Erfordert vorher freigegebenen (released) Export.
 */
export function canActorSubmitVendorPaymentRun(input: {
  run: { bankSubmissionStatus?: string; finalizedAt?: string | null };
  exportIsReleased: boolean;
  actor: { roleCodes: GovernanceRoleCode[] };
}): boolean {
  if (input.run.finalizedAt) return false;
  if (input.run.bankSubmissionStatus === "submitted_manually") return false;
  if (!input.exportIsReleased) return false;
  return canRoleSubmit(input.actor.roleCodes);
}

/**
 * VPGH-01: Sammelt Governance-Warnungen (nicht blockierend).
 */
export function getVendorPaymentGovernanceWarnings(input: VendorPaymentGovernanceInput): string[] {
  const policy = getVendorPaymentGovernancePolicy(input);
  return policy.warnings;
}

/** VPGH-04: Stabile Fehlerschlüssel für i18n. */
export const VENDOR_PAYMENT_GOVERNANCE_ERROR_KEYS = {
  dualApprovalRequired: "vpgm.dualApprovalRequired",
  secondApproverRequired: "vpgm.secondApproverRequired",
  actorAlreadyApprovedStage: "vpgm.actorAlreadyApprovedStage",
  actorNotAllowedForGovernanceStage: "vpgm.actorNotAllowedForGovernanceStage",
  runFinalized: "vpgm.runFinalized",
  exportRejected: "vpgm.exportRejected",
} as const;
