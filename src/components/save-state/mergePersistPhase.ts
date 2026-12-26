import type { SaveCommitPhase } from "./save-state-types";

/** Kombiniert Dirty/Success-Flash mit laufendem Speichern (Speichern dominiert). */
export function mergePersistPhase(base: SaveCommitPhase, saving: boolean): SaveCommitPhase {
  if (saving) return "saving";
  return base;
}
