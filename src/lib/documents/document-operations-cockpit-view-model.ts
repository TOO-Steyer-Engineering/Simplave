/**
 * P42q: Cockpit view models.
 */

import type { DocumentOperationsCockpitData, DocumentOperationsBuildContext } from "./document-operations-cockpit-types";
import { buildDocumentOperationsKpis } from "./document-operations-kpis";
import { buildDocumentOperationsTrendSeries, buildExceptionDistribution, buildDocumentTypeDistribution } from "./document-operations-trends";
import { summarizeWorkloadByDocumentType, summarizeWorkloadBySeverity, summarizeWorkloadByResponsibility } from "./document-operations-workload";

export function mapOperationsCockpitToViewModel(ctx: DocumentOperationsBuildContext): DocumentOperationsCockpitData {
  return {
    kpis: buildDocumentOperationsKpis(ctx),
    trends: [...buildDocumentOperationsTrendSeries(ctx), buildExceptionDistribution(ctx), buildDocumentTypeDistribution(ctx)],
    workload: [summarizeWorkloadByDocumentType(ctx), summarizeWorkloadBySeverity(ctx), summarizeWorkloadByResponsibility(ctx)],
  };
}
