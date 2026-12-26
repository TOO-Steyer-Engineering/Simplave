"use client";

import { useState } from "react";
import { SidebarMenuButton, useSidebar } from "@/components/ui/sidebar";
import { TimeTrackingPunchDialog } from "@/components/self-service/TimeTrackingPunchDialog";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { useT } from "@/i18n/useT";
import { SidebarSubmenuIcon } from "@/lib/nav/sidebar-submenu-icons";
import { sidebarNavSectionExtraClass } from "@/lib/nav/sidebar-nav-styles";
import { Routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

type TimeTrackingSidebarTriggerProps = {
  variant?: "submenu" | "extra";
  label?: React.ReactNode;
};

export function TimeTrackingSidebarTrigger({
  variant = "submenu",
  label,
}: TimeTrackingSidebarTriggerProps) {
  const t = useT();
  const mounted = useClientMounted();
  const { state: sidebarState, isMobile, setOpenMobile } = useSidebar();
  const isSidebarCollapsed = sidebarState === "collapsed";
  const title = typeof label === "string" ? label : t("nav.timeTracking");
  const isSubmenu = variant === "submenu";
  const [open, setOpen] = useState(false);
  const [employeeId, setEmployeeId] = useState<string | null>(null);

  const triggerLabel = label ?? t("nav.timeTracking");
  const icon = <SidebarSubmenuIcon href={Routes.selfService.timetracking} />;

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

  async function openPunch() {
    if (isMobile) setOpenMobile(false);
    const supabase = createSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setEmployeeId(null);
      setOpen(true);
      return;
    }
    const { data } = await supabase
      .from("hr_core_employees")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    setEmployeeId((data as { id?: string } | null)?.id ?? null);
    setOpen(true);
  }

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

  return (
    <>
      <SidebarMenuButton
        type="button"
        className={isSubmenu && isSidebarCollapsed ? "overflow-visible" : triggerButtonClass}
        title={title}
        aria-label={title}
        onClick={() => void openPunch()}
      >
        {isSubmenu && isSidebarCollapsed ? icon : navItemTriggerContent}
      </SidebarMenuButton>
      <TimeTrackingPunchDialog open={open} onOpenChange={setOpen} employeeId={employeeId} />
    </>
  );
}
