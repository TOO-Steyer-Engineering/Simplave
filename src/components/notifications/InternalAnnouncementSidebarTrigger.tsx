"use client";

import type { ReactNode } from "react";
import { SidebarMenuButton, useSidebar } from "@/components/ui/sidebar";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import { useNotificationDialog } from "@/lib/notifications/notification-dialog-context";
import { useT } from "@/i18n/useT";
import { SidebarSubmenuIcon } from "@/lib/nav/sidebar-submenu-icons";
import { sidebarNavSectionExtraClass } from "@/lib/nav/sidebar-nav-styles";
import { Routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

type Props = {
  variant?: "submenu" | "extra";
  label?: ReactNode;
};

export function InternalAnnouncementSidebarTrigger({ variant = "submenu", label }: Props) {
  const t = useT();
  const mounted = useClientMounted();
  const { state: sidebarState, isMobile, setOpenMobile } = useSidebar();
  const { setComposeOpen } = useNotificationDialog();
  const isSidebarCollapsed = sidebarState === "collapsed";
  const title = typeof label === "string" ? label : t("nav.internalAnnouncements");
  const isSubmenu = variant === "submenu";
  const icon = <SidebarSubmenuIcon href={Routes.hr.notifications} />;
  const triggerLabel = label ?? t("nav.internalAnnouncements");

  function openCompose() {
    setComposeOpen(true);
    if (isMobile) setOpenMobile(false);
  }

  const navItemTriggerContent = (
    <>
      {icon}
      <span className="min-w-0 flex-1 truncate text-left">{triggerLabel}</span>
    </>
  );

  const triggerButtonClass = cn(
    "w-full",
    isSubmenu ? "min-w-0 flex-1 text-sm" : sidebarNavSectionExtraClass(),
  );

  if (!mounted) {
    if (isSubmenu && isSidebarCollapsed) {
      return (
        <SidebarMenuButton className="overflow-visible" aria-label={title}>
          {icon}
        </SidebarMenuButton>
      );
    }
    return (
      <SidebarMenuButton type="button" className={triggerButtonClass} title={title} aria-label={title}>
        {navItemTriggerContent}
      </SidebarMenuButton>
    );
  }

  if (isSubmenu && isSidebarCollapsed) {
    return (
      <SidebarMenuButton
        type="button"
        className="overflow-visible"
        aria-label={title}
        onClick={openCompose}
      >
        {icon}
      </SidebarMenuButton>
    );
  }

  return (
    <SidebarMenuButton
      type="button"
      className={triggerButtonClass}
      title={title}
      aria-label={title}
      onClick={openCompose}
    >
      {navItemTriggerContent}
    </SidebarMenuButton>
  );
}
