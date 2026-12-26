/**
 * P43d: Pure helpers for external collaboration session access, allowed actions, state computation, and evidence submission.
 */

import type {
  ExternalSession,
  ExternalAllowedAction,
  ExternalAccessState,
  ExternalVisibilityRule,
  ExternalEvidencePayload,
} from "./document-operations-external-types";

const INTERNAL_ONLY_ACTIONS = new Set<string>([
  "governance_approve",
  "governance_reject",
  "escalation_dismiss",
  "major_incident_control",
  "status_transition_unrestricted",
]);

export function canAccessExternalSession(session: ExternalSession | null): boolean {
  if (!session) return false;
  if (session.status === "draft" || session.status === "revoked" || session.status === "closed") return false;
  return !isExternalSessionExpired(session);
}

export function resolveAllowedExternalActions(session: ExternalSession): ExternalAllowedAction[] {
  const raw = session.allowedActions ?? [];
  return raw.filter((a): a is ExternalAllowedAction =>
    ["provide_note", "upload_evidence", "confirm_request", "answer_questionnaire"].includes(a)
  );
}

export function computeExternalSessionState(session: ExternalSession): ExternalAccessState {
  if (session.status === "revoked") return "revoked";
  if (session.status === "closed") return "closed";
  if (isExternalSessionExpired(session)) return "expired";
  if (session.status === "active" || session.status === "responded") return "accessible";
  return "not_found";
}

export function isExternalSessionExpired(session: ExternalSession): boolean {
  return new Date(session.expiresAt) < new Date();
}

export function canSubmitExternalEvidence(session: ExternalSession, payload: ExternalEvidencePayload): boolean {
  if (!canAccessExternalSession(session)) return false;
  const allowed = resolveAllowedExternalActions(session);
  if (!allowed.includes("upload_evidence")) return false;
  if (!payload.attachmentReference || typeof payload.attachmentReference !== "string") return false;
  return true;
}

export function computeExternalBadge(session: ExternalSession): "active" | "responded" | "expired" | "revoked" | "closed" {
  if (session.status === "revoked") return "revoked";
  if (session.status === "closed") return "closed";
  if (isExternalSessionExpired(session)) return "expired";
  if (session.status === "responded") return "responded";
  return "active";
}

export function isInternalOnlyAction(action: string): boolean {
  return INTERNAL_ONLY_ACTIONS.has(action);
}

export function computeExternalVisibilityRule(session: ExternalSession | null): ExternalVisibilityRule {
  if (!session) {
    return { canView: false, canSubmit: false, allowedActions: [], reasonKey: "operationExternal.notFound" };
  }
  const state = computeExternalSessionState(session);
  if (state === "revoked") {
    return { canView: true, canSubmit: false, allowedActions: [], reasonKey: "operationExternal.revoked" };
  }
  if (state === "closed") {
    return { canView: true, canSubmit: false, allowedActions: [], reasonKey: "operationExternal.closed" };
  }
  if (state === "expired") {
    return { canView: true, canSubmit: false, allowedActions: [], reasonKey: "operationExternal.expired" };
  }
  const allowed = resolveAllowedExternalActions(session);
  return { canView: true, canSubmit: allowed.length > 0, allowedActions: allowed, reasonKey: null };
}
