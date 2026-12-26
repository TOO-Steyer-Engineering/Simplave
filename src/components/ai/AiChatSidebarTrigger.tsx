"use client";


import { SidebarMenuButton, sidebarMenuButtonVariants, useSidebar } from "@/components/ui/sidebar";
import {
  shellUtilityButtonActiveClass,
  shellUtilityButtonClass,
  shellUtilityButtonLayoutClass,
  sidebarNavSectionExtraClass,
  type ShellUtilityPlacement,
} from "@/lib/nav/sidebar-nav-styles";
import { cn } from "@/lib/utils";
import { Stars03 } from "@/components/icons/duotone";

type AiChatSidebarTriggerProps = {
  label: string;
  title: string;
  ariaLabel: string;
  onOpen: () => void;
  active?: boolean;
  variant?: "nav" | "footer";
  placement?: ShellUtilityPlacement;
};

/** Sidebar-Eintrag für den KI-Assistenten – bewusst ein natives button-Element. */
export function AiChatSidebarTrigger({
  label,
  title,
  ariaLabel,
  onOpen,
  active = false,
  variant = "nav",
  placement = "footer",
}: AiChatSidebarTriggerProps) {
  const { isMobile, setOpenMobile } = useSidebar();

  function handleOpen() {
    onOpen();
    if (isMobile) setOpenMobile(false);
  }

  if (variant === "footer") {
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
          "w-full justify-start",
          active
            ? shellUtilityButtonActiveClass(placement)
            : "bg-[var(--shell-muted-bg)] text-[var(--shell-text-primary)]",
        )}
        onClick={handleOpen}
      >
        <Stars03 className="size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-left group-data-[collapsible=icon]:hidden">
          {label}
        </span>
      </SidebarMenuButton>
    );
  }

  return (
    <button
      type="button"
      className={cn(
        sidebarMenuButtonVariants(),
        sidebarNavSectionExtraClass(),
        "relative z-10 cursor-pointer",
      )}
      aria-label={ariaLabel}
      title={title}
      onClick={handleOpen}
    >
      <Stars03 className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
    </button>
  );
}
