"use client";

import { feedbackToast } from "@/lib/ui/toast-managers";
import { mapAppToastToAddOptions, type AppToastCallOptions } from "@/lib/ui/app-toast-map";

function show(kind: "success" | "error" | "warning" | "info", title: string, options?: AppToastCallOptions) {
  return feedbackToast.add(mapAppToastToAddOptions(kind, title, options));
}

export const appToast = {
  success: (title: string, options?: AppToastCallOptions) => show("success", title, options),
  error: (title: string, options?: AppToastCallOptions) => show("error", title, options),
  warning: (title: string, options?: AppToastCallOptions) => show("warning", title, options),
  info: (title: string, options?: AppToastCallOptions) => show("info", title, options),
  dismiss: (id?: string | number) => {
    if (id == null) {
      // Base UI: close() ohne id schließt alle aktiven Toasts
      feedbackToast.close();
      return;
    }
    feedbackToast.close(String(id));
  },
};
