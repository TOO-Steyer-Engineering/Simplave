"use client";

import { MailSidebarTrigger } from "@/components/mail/MailSidebarTrigger";
import { ReceiptScanSidebarTrigger } from "@/components/finance/ReceiptScanSidebarTrigger";
import { InternalAnnouncementSidebarTrigger } from "@/components/notifications/InternalAnnouncementSidebarTrigger";
import { TimeTrackingSidebarTrigger } from "@/components/self-service/TimeTrackingSidebarTrigger";
import { isSidebarDialogItem, type SidebarItem } from "@/lib/nav/sidebar-nav-utils";

export function SidebarDialogNavItem({
  item,
  variant = "submenu",
}: {
  item: Pick<SidebarItem, "label" | "sidebarDialog">;
  variant?: "submenu" | "extra";
}) {
  if (!isSidebarDialogItem(item)) return null;
  if (item.sidebarDialog === "mail") {
    return <MailSidebarTrigger variant={variant} label={item.label} />;
  }
  if (item.sidebarDialog === "receiptScan") {
    return <ReceiptScanSidebarTrigger variant={variant} label={item.label} />;
  }
  if (item.sidebarDialog === "internalAnnouncement") {
    return <InternalAnnouncementSidebarTrigger variant={variant} label={item.label} />;
  }
  return <TimeTrackingSidebarTrigger variant={variant} label={item.label} />;
}
