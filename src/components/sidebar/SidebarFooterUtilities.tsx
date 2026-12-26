"use client";

import { InternalChatFooterTrigger } from "@/components/chat/InternalChatFooterTrigger";
import NotificationBell from "@/app/(main)/dashboard/NotificationBell";
import { AiChatSidebarTrigger } from "@/components/ai/AiChatSidebarTrigger";
import { useAiChatCopy } from "@/components/ai/AiChatWidget";
import { TimeTrackingPunchFooterTrigger } from "@/components/self-service/TimeTrackingPunchFooterTrigger";
import { useT } from "@/i18n/useT";
import { useAiChatBridgeOptional } from "@/lib/ai/ai-chat-bridge-context";
import { useInternalChatBridgeOptional } from "@/lib/chat/internal-chat-bridge-context";
import type { ShellUtilityPlacement } from "@/lib/nav/sidebar-nav-styles";
import { cn } from "@/lib/utils";

type SidebarFooterUtilitiesProps = {
  aiAssistantEnabled?: boolean;
  aiUserId?: string;
  onOpenAiChat?: () => void;
  internalChatEnabled?: boolean;
  onOpenInternalChat?: () => void;
  unreadChatCount?: number;
  showPunchClock?: boolean;
  placement?: ShellUtilityPlacement;
};

/**
 * Popup-Tools: Benachrichtigungen, Atlas, Chat, Stempeluhr.
 * Beschriftete Nav-Zeilen unter Erstellen in der Sidebar.
 */
export function SidebarFooterUtilities({
  aiAssistantEnabled,
  aiUserId,
  onOpenAiChat,
  internalChatEnabled,
  onOpenInternalChat,
  unreadChatCount = 0,
  showPunchClock = false,
  placement = "footer",
}: SidebarFooterUtilitiesProps) {
  const t = useT();
  const aiStrings = useAiChatCopy();
  const aiBridge = useAiChatBridgeOptional();
  const chatBridge = useInternalChatBridgeOptional();
  const showAtlas = Boolean(aiAssistantEnabled && aiUserId && onOpenAiChat);
  const showChat = Boolean(internalChatEnabled && onOpenInternalChat);
  const toolbarParts = [
    t("dashboard.notifications.title"),
    ...(showAtlas ? [aiStrings.navLabel] : []),
    ...(showChat ? [t("dashboard.internalChat.navLabel")] : []),
    ...(showPunchClock ? [t("selfService.punch.title")] : []),
  ];
  const toolbarLabel = toolbarParts.join(" · ");

  return (
    <div
      role="toolbar"
      aria-label={toolbarLabel}
      className={cn(
        "flex w-full min-w-0 flex-col gap-0.5 group-data-[collapsible=icon]:gap-1",
        placement === "footer" && "group-data-[collapsible=icon]:items-center",
      )}
    >
      <NotificationBell variant="footer" placement={placement} />
      {showAtlas && onOpenAiChat ? (
        <AiChatSidebarTrigger
          variant="footer"
          placement={placement}
          label={aiStrings.navLabel}
          title={aiStrings.title}
          ariaLabel={aiStrings.openAria}
          active={aiBridge?.open ?? false}
          onOpen={onOpenAiChat}
        />
      ) : null}
      {showChat && onOpenInternalChat ? (
        <InternalChatFooterTrigger
          placement={placement}
          active={chatBridge?.open ?? false}
          onOpen={onOpenInternalChat}
          unreadCount={unreadChatCount}
        />
      ) : null}
      {showPunchClock ? <TimeTrackingPunchFooterTrigger placement={placement} /> : null}
    </div>
  );
}
