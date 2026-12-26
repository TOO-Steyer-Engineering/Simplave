/**
 * P43w: Helpers for adoption reasoning summaries, checkpoint drivers, and adoption narratives.
 */

import type { AdoptionStateDto, AdoptionBlockerDto } from "./document-operations-adoption-types";

export function buildAdoptionReasoningSummary(
  state: AdoptionStateDto,
  blockers: AdoptionBlockerDto[]
): string[] {
  const lines: string[] = [];
  lines.push(`Progress: ${state.completedCount}/${state.totalCount} (${state.progressPercent}%)`);
  if (blockers.length > 0) {
    lines.push(`Blockers: ${blockers.map((b) => b.message).join("; ")}`);
  }
  return lines;
}

export function summarizeCheckpointDrivers(
  checkpoints: Array<{ checkpointType: string; checkpointStatus: string }>
): string[] {
  return checkpoints.map((c) => `${c.checkpointType}: ${c.checkpointStatus}`);
}

export function formatAdoptionNarrative(
  state: AdoptionStateDto,
  nextSteps: string[]
): string[] {
  const lines: string[] = [`${state.progressPercent}% complete`];
  if (nextSteps.length > 0) {
    lines.push("Next steps:");
    lines.push(...nextSteps.map((s) => `- ${s}`));
  }
  return lines;
}
