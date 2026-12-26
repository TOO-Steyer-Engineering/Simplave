/**
 * P43f: Human-readable explainability structures for predictive signals.
 */

import type { PredictiveSignalOutput } from "./document-operations-predictive-types";

export type PredictiveReasonBreakdown = {
  signalType: string;
  riskLevel: string;
  score: number;
  factors: string[];
  summaryKey: string;
};

export function buildPredictiveReasonBreakdown(signal: PredictiveSignalOutput): PredictiveReasonBreakdown {
  const summaryKey = signal.factors.length > 0
    ? `operationPredictive.factors.${signal.signalType}.${signal.factors[0]}`
    : `operationPredictive.factors.${signal.signalType}.baseline`;
  return {
    signalType: signal.signalType,
    riskLevel: signal.riskLevel,
    score: signal.score,
    factors: signal.factors,
    summaryKey,
  };
}

export function summarizePredictiveFactors(signals: PredictiveSignalOutput[]): string[] {
  return signals
    .filter((s) => s.score >= 25)
    .flatMap((s) => s.factors.map((f) => `${s.signalType}:${f}`));
}
