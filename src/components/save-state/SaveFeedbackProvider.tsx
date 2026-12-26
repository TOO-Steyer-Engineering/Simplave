"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { useT } from "@/i18n/useT";
import { appToast } from "@/lib/ui/app-toast";

export type SaveFeedbackContextValue = {
  /** Einheitliche Erfolgsrückmeldung (z. B. nach Persistenz). */
  showPersistSuccess: (message?: string) => void;
  /** Einheitliche Fehlerrückmeldung. */
  showPersistError: (message: string) => void;
  dismiss: () => void;
};

const SaveFeedbackContext = createContext<SaveFeedbackContextValue | null>(null);

export function SaveFeedbackProvider({ children }: { children: ReactNode }) {
  const t = useT();

  const dismiss = useCallback(() => {
    appToast.dismiss();
  }, []);

  const showPersistSuccess = useCallback(
    (message?: string) => {
      appToast.success(message ?? t("saveState.feedback.saved"));
    },
    [t],
  );

  const showPersistError = useCallback(
    (message: string) => {
      appToast.error(message || t("saveState.feedback.saveFailed"), {
        timing: { displayDuration: 9000 },
      });
    },
    [t],
  );

  const value = useMemo(
    () => ({ showPersistSuccess, showPersistError, dismiss }),
    [dismiss, showPersistError, showPersistSuccess],
  );

  return <SaveFeedbackContext.Provider value={value}>{children}</SaveFeedbackContext.Provider>;
}

export function useSaveFeedback(): SaveFeedbackContextValue {
  const ctx = useContext(SaveFeedbackContext);
  if (!ctx) {
    throw new Error("useSaveFeedback must be used within SaveFeedbackProvider");
  }
  return ctx;
}
