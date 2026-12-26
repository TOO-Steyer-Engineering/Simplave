export type InternalChatUiState = {
  compactX?: number;
  compactY?: number;
  compactW?: number;
  compactH?: number;
  expanded?: boolean;
  pinnedRoomIds?: string[];
};

export const INTERNAL_CHAT_PANEL_WIDTH_PX = 720;
export const INTERNAL_CHAT_COMPACT_DEFAULT_HEIGHT_PX = 640;
export const INTERNAL_CHAT_PANEL_MIN_WIDTH_PX = 565;
export const INTERNAL_CHAT_PANEL_MIN_HEIGHT_PX = 370;
export const INTERNAL_CHAT_PANEL_MIN_SIZE = {
  width: INTERNAL_CHAT_PANEL_MIN_WIDTH_PX,
  height: INTERNAL_CHAT_PANEL_MIN_HEIGHT_PX,
};

export function internalChatUiStorageKey(userId: string): string {
  return `easyerp.internal-chat.ui.v1.${userId}`;
}

function loadRaw(userId: string): InternalChatUiState {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(internalChatUiStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<InternalChatUiState>;
    return {
      compactX: typeof parsed.compactX === "number" ? parsed.compactX : undefined,
      compactY: typeof parsed.compactY === "number" ? parsed.compactY : undefined,
      compactW: typeof parsed.compactW === "number" ? parsed.compactW : undefined,
      compactH: typeof parsed.compactH === "number" ? parsed.compactH : undefined,
      expanded: Boolean(parsed.expanded),
      pinnedRoomIds: Array.isArray(parsed.pinnedRoomIds)
        ? parsed.pinnedRoomIds.filter((id): id is string => typeof id === "string")
        : [],
    };
  } catch {
    return {};
  }
}

export function loadInternalChatUiState(userId: string): InternalChatUiState {
  return loadRaw(userId);
}

export function saveInternalChatUiState(
  userId: string,
  patch: Partial<InternalChatUiState>,
): void {
  if (typeof window === "undefined") return;
  try {
    const next = { ...loadRaw(userId), ...patch };
    localStorage.setItem(internalChatUiStorageKey(userId), JSON.stringify(next));
  } catch {
    /* ignore */
  }
}
