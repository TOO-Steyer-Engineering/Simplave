"use client";

import { Clock } from "lucide-react";
import { SidebarMenuButton, useSidebar } from "@/components/ui/sidebar";
import { useTimeTrackingPunchDialog } from "@/lib/self-service/time-tracking-punch-dialog-context";
import {
  shellUtilityButtonClass,
  shellUtilityButtonLayoutClass,
  type ShellUtilityPlacement,
} from "@/lib/nav/sidebar-nav-styles";
import { useT } from "@/i18n/useT";

export function TimeTrackingPunchFooterTrigger({
  placement = "footer",
}: {
  placement?: ShellUtilityPlacement;
}) {
  const t = useT();
  const { isMobile, setOpenMobile } = useSidebar();
  const { employeeId, setOpen } = useTimeTrackingPunchDialog();
  const title = t("selfService.punch.title");

  if (!employeeId) return null;

  function openPunch() {
    setOpen(true);
    if (isMobile) setOpenMobile(false);
  }

  return (
    <SidebarMenuButton
      type="button"
      tooltip={{ children: title, side: placement === "header" ? "bottom" : "top" }}
      tooltipAlways
      aria-label={title}
      title={title}
      className={shellUtilityButtonClass(placement, shellUtilityButtonLayoutClass(placement))}
      onClick={openPunch}
    >
      <Clock className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-left group-data-[collapsible=icon]:hidden">
        {title}
      </span>
    </SidebarMenuButton>
  );
}
