/**
 * P42n: Resolution summary helpers for queue and detail UI.
 */

import type { DocumentResolutionSummary, ResolutionBuildContext, ResolutionOutcome } from "./document-resolution-types";
import { buildDocumentResolutionPlan } from "./document-resolution-engine";
import { evaluateExceptionClosure } from "./document-exception-closure";

export function buildDocumentResolutionSummary(ctx: ResolutionBuildContext): DocumentResolutionSummary {
  const plan = buildDocumentResolutionPlan(ctx);
  const closure = evaluateExceptionClosure(ctx);

  let overallOutcome: ResolutionOutcome;
  if (closure.isResolved) overallOutcome = "resolved";
  else if (closure.code === "escalated_further") overallOutcome = "escalated";
  else if (plan.totalRecommended > 0) overallOutcome = "unresolved";
  else overallOutcome = "partially_resolved";

  return { documentType: ctx.documentType, documentId: ctx.documentId, plan, closure, overallOutcome };
}
