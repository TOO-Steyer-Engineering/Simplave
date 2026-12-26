/**
 * P42m: Responsibility view model for UI rendering.
 */

import type { DocumentResponsibility, DocumentAssignmentSummary } from "./document-responsibility-types";

export type ResponsibilityViewModel = {
  kind: string;
  actorLabel: string;
  actorKind: string;
  urgency: string;
  status: string;
  reasonCode: string;
};

export type AssignmentSummaryViewModel = {
  responsibilities: ResponsibilityViewModel[];
  totalAssigned: number;
  totalUnassigned: number;
  hasEscalationOwner: boolean;
  hasReviewer: boolean;
};

export function mapResponsibilitiesToViewModel(responsibilities: DocumentResponsibility[]): ResponsibilityViewModel[] {
  return responsibilities.map((r) => ({
    kind: r.kind,
    actorLabel: r.actorLabel,
    actorKind: r.actorKind,
    urgency: r.urgency,
    status: r.status,
    reasonCode: r.reasonCode,
  }));
}

export function mapAssignmentSummaryToViewModel(summary: DocumentAssignmentSummary): AssignmentSummaryViewModel {
  return {
    responsibilities: mapResponsibilitiesToViewModel(summary.responsibilities),
    totalAssigned: summary.totalAssigned,
    totalUnassigned: summary.totalUnassigned,
    hasEscalationOwner: summary.hasEscalationOwner,
    hasReviewer: summary.hasReviewer,
  };
}
