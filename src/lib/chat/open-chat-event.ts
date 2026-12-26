import { OPEN_CHAT_EVENT } from "@/lib/notifications/live-notification-diff";

export function openChatEvent(roomId: string): CustomEvent<{ roomId: string }> {
  return new CustomEvent(OPEN_CHAT_EVENT, { detail: { roomId } });
}
