/**
 * P43n: Pure helpers for effective profile resolution, profile matching, obligation derivation, obligation state, effective profile summary, and badge.
 */

import type {
  OperationServiceProfile,
  OperationServiceProfileAssignment,
  OperationServiceObligation,
  EffectiveProfileSummaryDto,
  ServiceBadge,
} from "./document-operations-service-types";

export function resolveEffectiveServiceProfile(
  assignments: OperationServiceProfileAssignment[],
  profiles: OperationServiceProfile[]
): OperationServiceProfileAssignment | null {
  const active = assignments
    .filter((a) => profiles.some((p) => p.id === a.profileId && p.status === "active"))
    .sort((a, b) => new Date(b.assignedAt).getTime() - new Date(a.assignedAt).getTime());
  return active[0] ?? null;
}

export function evaluateServiceProfileMatch(
  profile: OperationServiceProfile,
  context: { documentId?: string; operationId?: string; caseGroupId?: string }
): boolean {
  if (profile.status !== "active") return false;
  const scope = profile.profileScope;
  if (!scope || scope === "all") return true;
  if (scope === "document" && context.documentId) return true;
  if (scope === "operation" && context.operationId) return true;
  if (scope === "case_group" && context.caseGroupId) return true;
  return false;
}

export function deriveServiceObligations(
  profile: OperationServiceProfile,
  _context: Record<string, unknown>
): Array<{ obligationType: string; dueAt: string | null }> {
  const handling = profile.handlingWindow as Record<string, unknown>;
  const obligations: Array<{ obligationType: string; dueAt: string | null }> = [];
  if (handling?.response_hours != null) {
    obligations.push({ obligationType: "response", dueAt: null });
  }
  if (handling?.resolution_hours != null) {
    obligations.push({ obligationType: "resolution", dueAt: null });
  }
  return obligations;
}

export function computeServiceObligationState(
  obligation: OperationServiceObligation,
  _now: string
): OperationServiceObligation["obligationStatus"] {
  return obligation.obligationStatus;
}

export function summarizeEffectiveServiceProfile(
  assignment: OperationServiceProfileAssignment,
  profile: OperationServiceProfile,
  obligations: OperationServiceObligation[]
): EffectiveProfileSummaryDto {
  const active = obligations.filter((o) => o.obligationStatus === "active").length;
  const breached = obligations.filter((o) => o.obligationStatus === "breached").length;
  return {
    profileId: profile.id,
    profileCode: profile.code,
    profileName: profile.name,
    assignmentSource: assignment.assignmentSource,
    activeObligations: active,
    breachedObligations: breached,
  };
}

export function computeServiceBadge(obligations: OperationServiceObligation[]): ServiceBadge {
  if (obligations.some((o) => o.obligationStatus === "breached")) return "breached";
  if (obligations.some((o) => o.obligationStatus === "active")) return "active";
  if (obligations.some((o) => o.obligationStatus === "waived")) return "waived";
  return "met";
}
