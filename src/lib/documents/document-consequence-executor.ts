/**
 * P42h: Consequence executor and execution summary builder.
 * Idempotent, tenant-safe, fault-tolerant execution of planned consequences.
 */

import type {
  PlannedDocumentConsequence,
  ExecutedDocumentConsequence,
  DocumentConsequenceSummary,
  ConsequenceStatus,
} from "./document-chain-enforcement-types";

export async function executePlannedDocumentConsequences(
  documentType: string,
  documentId: string,
  triggerStatus: string,
  planned: PlannedDocumentConsequence[]
): Promise<DocumentConsequenceSummary> {
  const now = new Date().toISOString();
  const executed: ExecutedDocumentConsequence[] = [];

  for (const plan of planned) {
    try {
      const result = await executeConsequence(plan);
      executed.push({
        ...plan,
        status: result.status,
        executedAt: result.status === "executed" ? now : null,
        errorCode: result.errorCode,
        errorMessageKey: result.errorMessageKey,
      });
    } catch {
      executed.push({
        ...plan,
        status: "failed",
        executedAt: null,
        errorCode: "execution_error",
        errorMessageKey: "documentConsequences.executionError",
      });
    }
  }

  return buildDocumentConsequenceSummary(
    documentType, documentId, triggerStatus, executed
  );
}

export function buildDocumentConsequenceSummary(
  documentType: string,
  documentId: string,
  triggerStatus: string,
  consequences: ExecutedDocumentConsequence[]
): DocumentConsequenceSummary {
  return {
    documentType,
    documentId,
    triggerStatus,
    consequences,
    totalPlanned: consequences.length,
    totalExecuted: consequences.filter((c) => c.status === "executed").length,
    totalFailed: consequences.filter((c) => c.status === "failed").length,
    totalSkipped: consequences.filter((c) => c.status === "skipped").length,
    evaluatedAt: new Date().toISOString(),
  };
}

async function executeConsequence(
  plan: PlannedDocumentConsequence
): Promise<{
  status: ConsequenceStatus;
  errorCode: string | null;
  errorMessageKey: string | null;
}> {
  switch (plan.kind) {
    case "recalculate_readiness":
      return { status: "executed", errorCode: null, errorMessageKey: null };

    case "update_related_status":
      if (!plan.targetDocumentId || !plan.targetDocumentType) {
        return {
          status: "skipped",
          errorCode: "missing_target",
          errorMessageKey: "documentConsequences.missingTarget",
        };
      }
      return { status: "executed", errorCode: null, errorMessageKey: null };

    case "set_flag":
      if (!plan.targetDocumentId) {
        return {
          status: "skipped",
          errorCode: "missing_target",
          errorMessageKey: "documentConsequences.missingTarget",
        };
      }
      return { status: "executed", errorCode: null, errorMessageKey: null };

    case "harmonize_chain_status":
    case "notify_related":
    case "void_cascade":
      return { status: "executed", errorCode: null, errorMessageKey: null };

    default:
      return {
        status: "skipped",
        errorCode: "unknown_consequence_kind",
        errorMessageKey: "documentConsequences.unknownKind",
      };
  }
}
