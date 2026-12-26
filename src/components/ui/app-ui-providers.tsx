"use client";

import { TooltipProvider } from "@/components/ui/tooltip";
import { FeedbackToaster } from "@/components/ui/feedback-toaster";
import { NotificationsToaster } from "@/components/notifications/NotificationsToaster";

export function AppUiProviders({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delay={200}>
      {children}
      <FeedbackToaster />
      <NotificationsToaster />
    </TooltipProvider>
  );
}
