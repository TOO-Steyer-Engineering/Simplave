"use client";


import { SidebarMenuButton, useSidebar } from "@/components/ui/sidebar";
import {
  shellUtilityBadgeRingClass,
  shellUtilityButtonActiveClass,
  shellUtilityButtonClass,
  shellUtilityButtonLayoutClass,
  type ShellUtilityPlacement,
} from "@/lib/nav/sidebar-nav-styles";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { MessageChatSquare } from "@/components/icons/duotone";

type InternalChatFooterTriggerProps = {
  onOpen: () => void;
  unreadCount?: number;
  active?: boolean;
  placement?: ShellUtilityPlacement;
};

export function InternalChatFooterTrigger({
  onOpen,
  unreadCount = 0,
  active = false,
  placement = "footer",
}: InternalChatFooterTriggerProps) {
  const t = useT();
  const { isMobile, setOpenMobile } = useSidebar();
  const title = t("dashboard.internalChat.title");
  const ariaLabel =
    unreadCount > 0
      ? `${t("dashboard.internalChat.openAria")}, ${t("dashboard.internalChat.unread", { count: unreadCount })}`
      : t("dashboard.internalChat.openAria");

  function handleOpen() {
    onOpen();
    if (isMobile) setOpenMobile(false);
  }

  return (
    <SidebarMenuButton
      type="button"
      tooltip={{ children: title, side: placement === "header" ? "bottom" : "top" }}
      tooltipAlways
      aria-label={ariaLabel}
      aria-pressed={active}
      data-active={active ? "" : undefined}
      className={cn(
        shellUtilityButtonClass(placement, shellUtilityButtonLayoutClass(placement)),
        active && shellUtilityButtonActiveClass(placement),
      )}
      onClick={handleOpen}
    >
      <MessageChatSquare className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-left group-data-[collapsible=icon]:hidden">
        {t("dashboard.internalChat.navLabel")}
      </span>
      {unreadCount > 0 ? (
        <span
          data-testid="internal-chat-unread"
          className={cn(
            "pointer-events-none z-10 flex h-4 min-w-4 items-center justify-center rounded-[3px] bg-[var(--status-bad)] px-0.5 text-[9px] font-semibold text-white ring-2",
            "ml-auto group-data-[collapsible=icon]:absolute group-data-[collapsible=icon]:top-0 group-data-[collapsible=icon]:right-0 group-data-[collapsible=icon]:ml-0 group-data-[collapsible=icon]:-translate-y-1/4 group-data-[collapsible=icon]:translate-x-1/4",
            shellUtilityBadgeRingClass(placement),
          )}
          aria-hidden="true"
        >
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      ) : null}
    </SidebarMenuButton>
  );
}
