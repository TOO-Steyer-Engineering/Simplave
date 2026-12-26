/**
 * P42n: Resolution engine – builds resolution plans from context.
 */

import type { DocumentResolutionPlan, ResolutionBuildContext } from "./document-resolution-types";
import { getApplicableResolutionPlaybooks } from "./document-resolution-playbooks";

export function buildDocumentResolutionPlan(ctx: ResolutionBuildContext): DocumentResolutionPlan {
  const playbooks = getApplicableResolutionPlaybooks(ctx);
  const totalActions = playbooks.reduce((sum, p) => sum + p.actions.length, 0);
  const totalRecommended = playbooks.reduce((sum, p) => sum + p.actions.filter((a) => a.status === "recommended").length, 0);

  return {
    documentType: ctx.documentType,
    documentId: ctx.documentId,
    playbooks,
    totalActions,
    totalRecommended,
  };
}
