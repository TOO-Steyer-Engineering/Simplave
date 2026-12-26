/**
 * P2.10: Auto-Closure Policy & Safeguards
 * Spec: p2_10_sla_escalation_governance_auto_closure_controls
 *
 * Kontrollierte Auto-Closure. Niemals stillschweigend.
 */

import type { SlaRecord } from "./sla-model";
import type { ResolutionStatus } from "./resolution-workflow";

/** Falllagen, für die Auto-Closure erlaubt ist */
const AUTO_CLOSURE_ALLOWED_STATUSES: ResolutionStatus[] = ["confirmed", "exception_granted"];

/** Falllagen, die NIEMALS automatisch geschlossen werden */
export const AUTO_CLOSURE_FORBIDDEN_STATUSES: ResolutionStatus[] = ["open", "in_review", "rejected"];

/** Prüft ob Fall für Auto-Closure eligible ist */
export function isEligibleForAutoClosure(
  resolutionStatus: ResolutionStatus,
  sla: SlaRecord,
  hasCompleteMetadata: boolean
): boolean {
  if (AUTO_CLOSURE_FORBIDDEN_STATUSES.includes(resolutionStatus)) return false;
  if (!AUTO_CLOSURE_ALLOWED_STATUSES.includes(resolutionStatus)) return false;
  if (sla.autoClosureDisabledAt) return false;
  if (sla.governanceEscalatedAt) return false; /* Bei aktiver Eskalation kein Auto-Closure */
  if (sla.autoClosedAt) return false; /* Bereits geschlossen */
  if (resolutionStatus === "exception_granted" && !hasCompleteMetadata) return false;
  return true;
}

/** Cooldown: Mindest-Inaktivität in Tagen vor Auto-Closure */
export const AUTO_CLOSURE_COOLDOWN_DAYS = 7;

/** Prüft ob Cooldown abgelaufen (Fall seit X Tagen inaktiv) */
export function isCooldownElapsed(lastActivityAt: Date | null, now: Date): boolean {
  if (!lastActivityAt) return true;
  const diff = now.getTime() - lastActivityAt.getTime();
  const days = diff / (24 * 60 * 60 * 1000);
  return days >= AUTO_CLOSURE_COOLDOWN_DAYS;
}
