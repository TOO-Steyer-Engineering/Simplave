"use client";

import { Toaster } from "@/components/ui/toast";
import { notificationToast } from "@/lib/ui/toast-managers";

/** Live notification viewport; Historie hängt am Bell-Host (`NotificationHistoryStack`). */
export function NotificationsToaster() {
  return <Toaster toastManager={notificationToast} />;
}
