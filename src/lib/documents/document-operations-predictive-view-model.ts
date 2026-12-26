/**
 * P43f: View models for workspace cards, queue badges, report widgets, and alert rows.
 */

import type { PredictiveSignalOutput, PredictiveAlert } from "./document-operations-predictive-types";

export type PredictiveSignalCardViewModel = {
  signalType: string;
  riskLevel: string;
  score: number;
  factorCount: number;
};

export type PredictiveAlertRowViewModel = {
  id: string;
  documentId: string | null;
  signalType: string;
  riskLevel: string;
  triggerReason: string;
  status: string;
  createdAt: string;
};

export function mapSignalToCardViewModel(signal: PredictiveSignalOutput): PredictiveSignalCardViewModel {
  return {
    signalType: signal.signalType,
    riskLevel: signal.riskLevel,
    score: signal.score,
    factorCount: signal.factors.length,
  };
}

export function mapAlertToRowViewModel(alert: PredictiveAlert): PredictiveAlertRowViewModel {
  return {
    id: alert.id,
    documentId: alert.documentId,
    signalType: alert.signalType,
    riskLevel: alert.riskLevel,
    triggerReason: alert.triggerReason,
    status: alert.status,
    createdAt: alert.createdAt,
  };
}
