/** Task UI payloads attached to assistant messages. */
export type TaskChatPayload = import("./document-task-types").TaskChatPayload;
export type ChatMailHandoff = import("./mail-prefill-types").MailHandoffPrepareInput;
export type AtlasFollowUpContext = import("./atlas-follow-up").AtlasFollowUpContext;
export type AtlasBriefingAction = import("./atlas-follow-up").AtlasBriefingAction;

export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  taskPayload?: TaskChatPayload;
  mailHandoff?: ChatMailHandoff;
  atlasFollowUp?: AtlasFollowUpContext;
  atlasActions?: AtlasBriefingAction[];
};

export type ChatSession = {
  id: string;
  title: string;
  messages: ChatMessage[];
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
  activeTaskId?: string | null;
  taskMeta?: {
    taskType?: string;
    progressLabel?: string;
    status?: string;
  };
  taskContinuation?: {
    nextTaskType: string;
    parentTaskId: string;
    label: string;
  } | null;
  taskPickOptions?: import("./document-task-types").PickOption[];
  taskPreview?: import("./document-task-types").DocumentPreviewVm;
  taskShowConfirm?: boolean;
};

export type ChatStore = {
  activeSessionId: string | null;
  sessions: ChatSession[];
  expanded: boolean;
};

export const MAX_UNPINNED_SESSIONS = 20;

export function chatStorageKey(userId: string): string {
  return `easyerp.ai-chat.v2.${userId}`;
}

export function chatUiStorageKey(userId: string): string {
  return `easyerp.ai-chat.ui.v1.${userId}`;
}

export function uid(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function deriveSessionTitle(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user" && m.content.trim());
  if (!firstUser) return "";
  const text = firstUser.content.trim().replace(/\s+/g, " ");
  return text.length > 48 ? `${text.slice(0, 45)}…` : text;
}

export function trimUnpinnedSessions(sessions: ChatSession[]): ChatSession[] {
  const pinned = sessions.filter((s) => s.pinned);
  const unpinned = sessions
    .filter((s) => !s.pinned)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const keptUnpinned = unpinned.slice(0, MAX_UNPINNED_SESSIONS);
  const keptIds = new Set([...pinned, ...keptUnpinned].map((s) => s.id));
  return sessions.filter((s) => keptIds.has(s.id));
}

export function sortSessionsForDisplay(sessions: ChatSession[]): ChatSession[] {
  const pinned = sessions.filter((s) => s.pinned).sort((a, b) => b.updatedAt - a.updatedAt);
  const unpinned = sessions.filter((s) => !s.pinned).sort((a, b) => b.updatedAt - a.updatedAt);
  return [...pinned, ...unpinned];
}

export function isEmptyChatSession(session: ChatSession): boolean {
  return session.messages.length === 0;
}

export function visibleChatSessions(sessions: ChatSession[]): ChatSession[] {
  return sessions.filter((s) => !isEmptyChatSession(s));
}

export function persistableChatStore(store: ChatStore): ChatStore {
  const sessions = trimUnpinnedSessions(visibleChatSessions(store.sessions));
  const activeStillThere =
    typeof store.activeSessionId === "string" &&
    sessions.some((s) => s.id === store.activeSessionId);
  const fallback =
    [...sessions].sort((a, b) => b.updatedAt - a.updatedAt)[0]?.id ?? null;
  return {
    ...store,
    sessions,
    activeSessionId: activeStillThere ? store.activeSessionId : fallback,
  };
}

export function discardEmptyChatSessions(store: ChatStore): ChatStore {
  return persistableChatStore(store);
}

export function startNewChatInStore(store: ChatStore, now = Date.now()): ChatStore {
  const active = store.sessions.find((s) => s.id === store.activeSessionId);
  if (active && isEmptyChatSession(active)) return store;

  const reusable = store.sessions.find((s) => isEmptyChatSession(s));
  if (reusable) {
    return { ...store, activeSessionId: reusable.id };
  }

  const session = createEmptySession(now);
  return {
    ...store,
    activeSessionId: session.id,
    sessions: [session, ...store.sessions],
  };
}

export function deleteChatSessionInStore(
  store: ChatStore,
  sessionId: string,
  now = Date.now(),
): ChatStore {
  const remaining = store.sessions.filter((s) => s.id !== sessionId);
  if (store.activeSessionId !== sessionId) {
    return { ...store, sessions: remaining };
  }

  const visible = visibleChatSessions(remaining);
  const draft = createEmptySession(now);
  return {
    ...store,
    activeSessionId: draft.id,
    sessions: [draft, ...visible],
  };
}

export function createEmptySession(now = Date.now()): ChatSession {
  return {
    id: uid(),
    title: "",
    messages: [],
    pinned: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function emptyStore(): ChatStore {
  return {
    activeSessionId: null,
    sessions: [],
    expanded: false,
  };
}

export function normalizeStore(raw: unknown): ChatStore {
  if (!raw || typeof raw !== "object") return emptyStore();

  const data = raw as Partial<ChatStore>;
  const sessions = Array.isArray(data.sessions)
    ? data.sessions
        .filter((s): s is ChatSession => Boolean(s && typeof s === "object" && typeof s.id === "string"))
        .map((s) => ({
          id: s.id,
          title: typeof s.title === "string" ? s.title : "",
          messages: Array.isArray(s.messages)
            ? s.messages
                .filter(
                  (m): m is ChatMessage =>
                    Boolean(
                      m && typeof m === "object" && typeof m.id === "string" && typeof m.content === "string",
                    ),
                )
                .map((m) => ({
                  ...m,
                  mailHandoff:
                    m.mailHandoff &&
                    typeof m.mailHandoff === "object" &&
                    typeof (m.mailHandoff as ChatMailHandoff).customerId === "string"
                      ? (m.mailHandoff as ChatMailHandoff)
                      : undefined,
                  atlasFollowUp:
                    m.atlasFollowUp && typeof m.atlasFollowUp === "object"
                      ? (m.atlasFollowUp as AtlasFollowUpContext)
                      : undefined,
                  atlasActions: Array.isArray(m.atlasActions)
                    ? (m.atlasActions as AtlasBriefingAction[])
                    : undefined,
                }))
            : [],
          pinned: Boolean(s.pinned),
          createdAt: typeof s.createdAt === "number" ? s.createdAt : Date.now(),
          updatedAt: typeof s.updatedAt === "number" ? s.updatedAt : Date.now(),
        }))
    : [];

  return persistableChatStore({
    activeSessionId: typeof data.activeSessionId === "string" ? data.activeSessionId : null,
    sessions,
    expanded: Boolean(data.expanded),
  });
}

export function loadChatStore(userId: string): ChatStore {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = localStorage.getItem(chatStorageKey(userId));
    if (!raw) {
      const migrated = migrateLegacySession(userId);
      if (migrated) return migrated;
      return emptyStore();
    }
    return normalizeStore(JSON.parse(raw));
  } catch {
    return emptyStore();
  }
}

export function saveChatStore(userId: string, store: ChatStore): void {
  if (typeof window === "undefined") return;
  const next = persistableChatStore(store);
  try {
    localStorage.setItem(chatStorageKey(userId), JSON.stringify(next));
  } catch {
    /* quota / private mode */
  }
}

function migrateLegacySession(userId: string): ChatStore | null {
  try {
    const raw = sessionStorage.getItem("easyerp.ai-chat.v1");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { messages?: ChatMessage[]; open?: boolean };
    if (!Array.isArray(parsed.messages) || parsed.messages.length === 0) return null;

    const session = createEmptySession();
    session.messages = parsed.messages;
    session.title = deriveSessionTitle(parsed.messages) || session.title;
    session.updatedAt = Date.now();

    const store: ChatStore = {
      activeSessionId: session.id,
      sessions: [session],
      expanded: false,
    };
    saveChatStore(userId, store);
    sessionStorage.removeItem("easyerp.ai-chat.v1");
    return store;
  } catch {
    return null;
  }
}

export type ChatUiState = {
  open: boolean;
  compactX?: number;
  compactY?: number;
  compactW?: number;
  compactH?: number;
};

function loadChatUiRaw(userId: string): ChatUiState {
  if (typeof window === "undefined") return { open: false };
  try {
    const raw = localStorage.getItem(chatUiStorageKey(userId));
    if (!raw) return { open: false };
    const parsed = JSON.parse(raw) as Partial<ChatUiState>;
    return {
      open: Boolean(parsed.open),
      compactX: typeof parsed.compactX === "number" ? parsed.compactX : undefined,
      compactY: typeof parsed.compactY === "number" ? parsed.compactY : undefined,
      compactW: typeof parsed.compactW === "number" ? parsed.compactW : undefined,
      compactH: typeof parsed.compactH === "number" ? parsed.compactH : undefined,
    };
  } catch {
    return { open: false };
  }
}

export function loadChatUiState(userId: string): ChatUiState {
  return loadChatUiRaw(userId);
}

export function saveChatUiState(userId: string, patch: Partial<ChatUiState>): void {
  if (typeof window === "undefined") return;
  try {
    const next = { ...loadChatUiRaw(userId), ...patch };
    localStorage.setItem(chatUiStorageKey(userId), JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function loadChatOpen(userId: string): boolean {
  return loadChatUiRaw(userId).open;
}

export function saveChatOpen(userId: string, open: boolean): void {
  saveChatUiState(userId, { open });
}
