"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { SaveCommitPhase } from "./save-state-types";

/**
 * Dirty-Erkennung per JSON-String. Baseline aus Server-Props nur dann übernommen,
 * wenn aktueller Stand mit den Props übereinstimmt (Navigation/Revalidate ohne lokale Änderungen).
 * Nach erfolgreichem Speichern: Baseline = aktueller Stand (ohne sofortige Überschreibung durch stale Props).
 */
export function useDirtySerialized(initialSerialized: string, currentSerialized: string) {
  const baseline = useRef(initialSerialized);
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    if (initialSerialized === currentSerialized) {
      baseline.current = initialSerialized;
      bump();
    }
  }, [initialSerialized, currentSerialized]);

  const dirty = currentSerialized !== baseline.current;

  const commitSuccess = useCallback(() => {
    baseline.current = currentSerialized;
    bump();
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1200);
  }, [currentSerialized]);

  const phase = useMemo((): SaveCommitPhase => {
    if (savedFlash) return "saved_success";
    return dirty ? "dirty" : "idle_clean";
  }, [dirty, savedFlash]);

  return { dirty, phase, commitSuccess };
}
