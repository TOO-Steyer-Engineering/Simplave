export type ChatActionResult = { ok: true; id?: string } | { ok: false; error: string };

export type ChatRoom = {
  roomId: string;
  kind: "dm" | "group";
  title: string | null;
  peerName: string | null;
  peerUserId: string | null;
  lastMessageAt: string | null;
  lastAuthorId: string | null;
  lastReadAt: string;
  unread: boolean;
};

export type ChatMember = {
  userId: string;
  displayName: string;
};

export type ChatMessageReaction = {
  emoji: string;
  count: number;
  mine: boolean;
};

export type ChatMessage = {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
  seen: boolean;
  kind: "text" | "call_event";
  reactions: ChatMessageReaction[];
};

export type ChatCandidate = {
  userId: string;
  displayName: string;
};
