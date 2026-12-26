"use client";

import { notificationToast } from "@/lib/ui/toast-managers";
import { mapAppToastToAddOptions, type AppToastCallOptions } from "@/lib/ui/app-toast-map";

function show(kind: "success" | "error" | "warning" | "info", title: string, options?: AppToastCallOptions) {
  return notificationToast.add(mapAppToastToAddOptions(kind, title, options));
}

export const notificationToastApi = {
  success: (title: string, options?: AppToastCallOptions) => show("success", title, options),
  error: (title: string, options?: AppToastCallOptions) => show("error", title, options),
  warning: (title: string, options?: AppToastCallOptions) => show("warning", title, options),
  info: (title: string, options?: AppToastCallOptions) => show("info", title, options),
};
