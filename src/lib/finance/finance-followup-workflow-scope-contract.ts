/**
 * Phase-0-Alignment — compile-time scope contract only.
 * No runtime workflow behavior; no persistence.
 *
 * @see docs/finance/FINANCE_FOLLOWUP_WORKFLOW_PHASE0_ALIGNMENT.md
 */

import type { ReceivablesSavedViewSurface } from "./receivables-saved-views";

/**
 * Mögliche Zuschnitte des Follow-up-/Workflow-Blocks (Doku §2).
 * Preferred first-stage model is documented in the alignment markdown, not enforced here.
 */
export type WorkflowScopeDecisionVariant =
  | "receivables_workflow_and_views"
  | "url_filter_first_across_domains"
  | "explicit_followup_entity";

/**
 * Saved-view surfaces that already follow the canonical URL/query contract (Receivables).
 * Future AP or other domains require explicit scope — see alignment doc §3.
 */
export type FinanceFollowupCanonicalSavedViewSurfacePhase0 = ReceivablesSavedViewSurface;
