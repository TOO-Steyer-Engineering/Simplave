export function isRoomUnread(input: {
  lastMessageAt: string | null;
  lastReadAt: string;
  lastAuthorId: string | null;
  viewerId: string;
}): boolean {
  if (!input.lastMessageAt || !input.lastAuthorId) return false;
  if (input.lastAuthorId === input.viewerId) return false;
  return Date.parse(input.lastMessageAt) > Date.parse(input.lastReadAt);
}
