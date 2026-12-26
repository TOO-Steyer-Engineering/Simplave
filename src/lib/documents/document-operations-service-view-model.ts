/**
 * P43n: View models for service profile cards, active obligations, breach obligation banners, and executive/reporting summaries.
 */

import type { OperationServiceObligation, EffectiveProfileSummaryDto } from "./document-operations-service-types";

export type ServiceProfileCardViewModel = {
  id: string;
  code: string;
  name: string;
  status: string;
  assignmentSource: string;
  activeObligations: number;
  breachedObligations: number;
};

export type ObligationListViewModel = {
  id: string;
  obligationType: string;
  status: string;
  dueAt: string | null;
};

export type BreachBannerViewModel = {
  obligationId: string;
  obligationType: string;
  profileName: string;
};

export function mapToServiceProfileCard(summary: EffectiveProfileSummaryDto): ServiceProfileCardViewModel {
  return {
    id: summary.profileId,
    code: summary.profileCode,
    name: summary.profileName,
    status: "active",
    assignmentSource: summary.assignmentSource,
    activeObligations: summary.activeObligations,
    breachedObligations: summary.breachedObligations,
  };
}

export function mapObligationToListRow(obligation: OperationServiceObligation): ObligationListViewModel {
  return {
    id: obligation.id,
    obligationType: obligation.obligationType,
    status: obligation.obligationStatus,
    dueAt: obligation.dueAt,
  };
}

export function mapToBreachBanner(obligation: OperationServiceObligation, profileName: string): BreachBannerViewModel {
  return {
    obligationId: obligation.id,
    obligationType: obligation.obligationType,
    profileName,
  };
}
