"use client";

import { Menu } from "lucide-react";
import NotificationBell from "@/app/(main)/dashboard/NotificationBell";
import { useShellHeaderInsetRender } from "@/components/shell/ShellHeaderInset";
import { useShellMainHeaderSlotRender } from "@/components/shell/ShellMainHeaderSlot";
import { useSidebar } from "@/components/ui/sidebar";
import { useT } from "@/i18n/useT";
import { MOBILE_DOCK_BAR_INSET_CLASS, MOBILE_DOCK_EDGE_BUTTON_CLASS } from "@/lib/ui/mobile-viewport";
import { cn } from "@/lib/utils";

export function MobileChromeHeader() {
  const t = useT();
  const { openMobile, setOpenMobile } = useSidebar();
  const inset = useShellHeaderInsetRender();
  const mainHeaderSlot = useShellMainHeaderSlotRender();

  return (
    <header
      data-mobile-chrome-header
      className={cn(
        "relative z-50 flex min-h-[44px] shrink-0 items-stretch",
        "border-t border-[var(--shell-border-subtle)] bg-[var(--shell-main-bg)]",
        "touch-manipulation",
        MOBILE_DOCK_BAR_INSET_CLASS,
      )}
    >
      <button
        type="button"
        data-slot="sidebar-trigger"
        data-mobile-chrome-edge="start"
        className={cn(MOBILE_DOCK_EDGE_BUTTON_CLASS, "justify-start")}
        aria-label={openMobile ? t("nav.sidebarCollapse") : t("nav.sidebarExpand")}
        aria-expanded={openMobile}
        onClick={() => setOpenMobile(!openMobile)}
      >
        <Menu className="size-5" aria-hidden />
      </button>
      <div className="flex min-w-0 flex-[3] items-center justify-center overflow-x-auto px-1">
        {inset}
        {mainHeaderSlot}
      </div>
      <div
        data-mobile-chrome-edge="end"
        className="flex min-w-0 flex-1 items-stretch justify-end"
      >
        <NotificationBell variant="dock" />
      </div>
    </header>
  );
}
