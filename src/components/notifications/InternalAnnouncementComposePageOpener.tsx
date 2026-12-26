"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useNotificationDialog } from "@/lib/notifications/notification-dialog-context";
import { Routes } from "@/lib/routes";

/** Bookmark/Atlas: gleichen Compose-Dialog öffnen, danach zurück zur Übersicht. */
export function InternalAnnouncementComposePageOpener() {
  const router = useRouter();
  const { setComposeOpen, composeOpen } = useNotificationDialog();
  const sawOpen = useRef(false);

  useEffect(() => {
    setComposeOpen(true);
  }, [setComposeOpen]);

  useEffect(() => {
    if (composeOpen) sawOpen.current = true;
    if (sawOpen.current && !composeOpen) {
      router.replace(Routes.dashboard);
    }
  }, [composeOpen, router]);

  return null;
}
