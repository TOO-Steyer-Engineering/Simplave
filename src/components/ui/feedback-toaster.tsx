"use client";

import { Toaster } from "@/components/ui/toast";
import { feedbackToast } from "@/lib/ui/toast-managers";

export function FeedbackToaster() {
  return <Toaster toastManager={feedbackToast} position="top-right" />;
}
