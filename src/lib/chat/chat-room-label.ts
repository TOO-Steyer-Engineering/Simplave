import type { ChatRoom } from "@/lib/chat/chat-types";

export function chatRoomLabel(
  room: Pick<ChatRoom, "kind" | "title" | "peerName">,
  fallback: string,
  extras?: { otherAuthorName?: string | null },
): string {
  const peer = room.peerName?.trim();
  const other = extras?.otherAuthorName?.trim();
  if (room.kind !== "group") {
    if (peer) return peer;
    if (other) return other;
  }
  const title = room.title?.trim();
  if (title) return title;
  if (peer) return peer;
  if (other) return other;
  return fallback;
}
