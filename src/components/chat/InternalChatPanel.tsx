"use client";

import React from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Maximize2,
  MessageSquarePlus,
  Mic,
  Minimize2,
  Pin,
  PinOff,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import {
  addChatMemberAction,
  createGroupAction,
  endChatCallForAllAction,
  ensureDmAction,
  leaveChatRoomAction,
  listChatCandidatesAction,
  listChatMembersAction,
  listChatMessagesAction,
  listChatRoomsAction,
  markChatReadAction,
  removeChatMemberAction,
  sendChatMessageAction,
  startChatCallAction,
  toggleChatReactionAction,
} from "@/app/(main)/dashboard/chat/actions";
import { chatRoomLabel } from "@/lib/chat/chat-room-label";
import type { ChatCandidate, ChatMember, ChatMessage, ChatRoom } from "@/lib/chat/chat-types";
import {
  INTERNAL_CHAT_MESSAGE_POLL_MS,
  useInternalChatBridge,
} from "@/lib/chat/internal-chat-bridge-context";
import { livekitFailureI18nKey } from "@/lib/chat/livekit-connection-state";
import {
  INTERNAL_CHAT_COMPACT_DEFAULT_HEIGHT_PX,
  INTERNAL_CHAT_PANEL_MIN_HEIGHT_PX,
  INTERNAL_CHAT_PANEL_MIN_SIZE,
  INTERNAL_CHAT_PANEL_MIN_WIDTH_PX,
  INTERNAL_CHAT_PANEL_WIDTH_PX,
  loadInternalChatUiState,
  saveInternalChatUiState,
} from "@/lib/chat/internal-chat-ui-storage";
import { ChatMessageReactions } from "@/components/chat/ChatMessageReactions";
import {
  CallStartDialog,
  type CallStartSelection,
} from "@/components/chat/CallStartDialog";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { ChatUserMessageAvatar } from "@/components/chat/ChatMessageAvatar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { BackButton } from "@/components/ui/back-button";
import { CloseButton } from "@/components/ui/close-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ChatSurface,
  ChatSurfaceBody,
  ChatSurfaceComposer,
  ChatSurfaceEmpty,
  ChatSurfaceHeader,
  ChatSurfaceIconButton,
} from "@/components/chat/ChatSurface";
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from "@/components/ui/message";
import {
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerRoot,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { useSimplaveLayout } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
import { useDraggablePanel } from "@/lib/ai/use-draggable-panel";
import { useResizablePanel } from "@/lib/ai/use-resizable-panel";
import {
  AI_CHAT_MOBILE_MARGIN_PX,
  clampPanelSize,
  defaultCompactPosition,
  fillChatStageShellStyle,
  type AiChatPanelSize,
  useAiChatShellBounds,
} from "@/lib/ai/use-ai-chat-shell-bounds";
import {
  MOBILE_OVERLAY_CHROME_FLUSH_CLASS,
  MOBILE_OVERLAY_SAFE_AREA_CLASS,
} from "@/lib/ui/mobile-viewport";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import { sidebarUserInitials } from "@/lib/hr/sidebar-user-display-name";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { appToast } from "@/lib/ui/app-toast";
import { shouldFillChatStage } from "@/lib/ui/simplave-breakpoints";
import { cn } from "@/lib/utils";

type ChatPickerMode = "dm" | "group" | "add-member";

const KNOWN_CHAT_ERRORS = new Set([
  "empty",
  "too_long",
  "forbidden",
  "holding_violation",
  "last_member",
  "dm_locked",
  "invalid_emoji",
]);

type InternalChatPanelProps = {
  userId: string;
  userAvatarUrl?: string | null;
};

function resolveChatError(t: (key: string) => string, error: string): string {
  if (KNOWN_CHAT_ERRORS.has(error)) {
    return t(`dashboard.internalChat.errors.${error}`);
  }
  return error;
}

function resolveCallStartError(t: (key: string) => string, error?: string): string {
  const key =
    error === "call_full"
      ? "dashboard.internalChat.call.failures.callFull"
      : error === "livekit_unconfigured"
        ? livekitFailureI18nKey("livekit_unconfigured")
        : error === "livekit_unreachable"
          ? livekitFailureI18nKey("livekit_unreachable")
          : "dashboard.internalChat.call.failed";
  const translated = t(key);
  return translated === key ? "Anruf konnte nicht gestartet werden." : translated;
}

function resolveCallStartBusy(t: (key: string) => string): string {
  const key = "dashboard.internalChat.call.busy";
  const translated = t(key);
  return translated === key
    ? "Ein anderer Anruf ist bereits aktiv."
    : translated;
}

function resolveCallEventLine(t: (key: string) => string, body: string): string {
  const key = `dashboard.internalChat.call.events.${body}`;
  const translated = t(key);
  return translated === key ? body : translated;
}

function ChatRoomListAvatar({
  room,
  label,
}: {
  room: ChatRoom;
  label: string;
}) {
  const avatar =
    room.kind === "dm"
      ? room.peerUserId
        ? (
            <ChatUserMessageAvatar
              userId={room.peerUserId}
              name={room.peerName ?? label}
              className="size-9 shrink-0"
            />
          )
        : (
            <Avatar size="default" className="size-9 shrink-0 rounded-[5px] after:rounded-[5px]">
              <AvatarFallback className="rounded-[5px] text-xs font-medium">
                {sidebarUserInitials(label)}
              </AvatarFallback>
            </Avatar>
          )
      : (
          <Avatar size="default" className="size-9 shrink-0 rounded-[5px] after:rounded-[5px]">
            <AvatarFallback className="rounded-[5px] bg-muted text-muted-foreground">
              <Users className="size-4 shrink-0" aria-hidden="true" />
            </AvatarFallback>
          </Avatar>
        );

  return <span aria-hidden="true" className="shrink-0">{avatar}</span>;
}

function sortRooms(rooms: ChatRoom[], pinnedRoomIds: string[]): ChatRoom[] {
  const pinned = new Set(pinnedRoomIds);
  return [...rooms].sort((a, b) => {
    const ap = pinned.has(a.roomId) ? 1 : 0;
    const bp = pinned.has(b.roomId) ? 1 : 0;
    if (ap !== bp) return bp - ap;
    const at = a.lastMessageAt ?? "";
    const bt = b.lastMessageAt ?? "";
    return bt.localeCompare(at);
  });
}

export function InternalChatPanel({ userId, userAvatarUrl }: InternalChatPanelProps) {
  const t = useT();
  const format = useRegionalFormatters();
  const mounted = useClientMounted();
  const isMobile = shouldFillChatStage(useSimplaveLayout());
  const {
    open,
    setOpen,
    roomId,
    setRoomId,
    refreshUnreadCount,
    callSession,
    setCallSession,
    callsHealth,
  } = useInternalChatBridge();

  const callsReady =
    callsHealth?.configured === true && callsHealth?.signalingReachable === true;

  function roomLabel(
    room: ChatRoom,
    extras?: { otherAuthorName?: string | null },
  ): string {
    return chatRoomLabel(room, t("dashboard.internalChat.navLabel"), extras);
  }

  const [rooms, setRooms] = React.useState<ChatRoom[]>([]);
  const [roomsLoading, setRoomsLoading] = React.useState(false);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);

  const [pickerMode, setPickerMode] = React.useState<ChatPickerMode | null>(null);
  const [candidates, setCandidates] = React.useState<ChatCandidate[] | null>(null);
  const [groupTitle, setGroupTitle] = React.useState("");
  const [groupMemberIds, setGroupMemberIds] = React.useState<string[]>([]);
  const [pickerBusy, setPickerBusy] = React.useState(false);

  const [members, setMembers] = React.useState<ChatMember[]>([]);
  const [membersLoading, setMembersLoading] = React.useState(false);
  const [membersRoomId, setMembersRoomId] = React.useState<string | null>(null);

  const [expanded, setExpanded] = React.useState(false);
  const [pinnedRoomIds, setPinnedRoomIds] = React.useState<string[]>([]);
  const [savedCompactPos, setSavedCompactPos] = React.useState<{
    x: number;
    y: number;
  } | null>(null);
  const [savedCompactSize, setSavedCompactSize] = React.useState<AiChatPanelSize | null>(
    null,
  );
  const [leaveConfirmOpen, setLeaveConfirmOpen] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const [callDialogMode, setCallDialogMode] = React.useState<"audio" | "video" | null>(
    null,
  );
  const [callStartPending, setCallStartPending] = React.useState(false);
  const callStartPendingRef = React.useRef(false);
  const callStartGenerationRef = React.useRef(0);
  const callDialogRef = React.useRef<{
    roomId: string;
    mode: "audio" | "video";
    generation: number;
  } | null>(null);
  const callSessionRef = React.useRef(callSession);
  const currentRoomIdRef = React.useRef(roomId);
  const membersRequestGenerationRef = React.useRef(0);
  const uiHydratedRef = React.useRef(false);
  callSessionRef.current = callSession;
  currentRoomIdRef.current = roomId;

  const activeRoom = React.useMemo(
    () => rooms.find((room) => room.roomId === roomId) ?? null,
    [roomId, rooms],
  );
  const sortedRooms = React.useMemo(
    () => sortRooms(rooms, pinnedRoomIds),
    [pinnedRoomIds, rooms],
  );
  const roomPinned = Boolean(roomId && pinnedRoomIds.includes(roomId));

  React.useEffect(() => {
    if (!mounted || uiHydratedRef.current) return;
    uiHydratedRef.current = true;
    const ui = loadInternalChatUiState(userId);
    setExpanded(Boolean(ui.expanded));
    setPinnedRoomIds(ui.pinnedRoomIds ?? []);
    if (typeof ui.compactX === "number" && typeof ui.compactY === "number") {
      setSavedCompactPos({ x: ui.compactX, y: ui.compactY });
    }
    if (typeof ui.compactW === "number" && typeof ui.compactH === "number") {
      setSavedCompactSize({ width: ui.compactW, height: ui.compactH });
    }
  }, [mounted, userId]);

  const loadRooms = React.useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setRoomsLoading(true);
    const result = await listChatRoomsAction();
    if (!opts?.silent) setRoomsLoading(false);
    if (!result.ok) {
      appToast.error(resolveChatError(t, result.error));
      return;
    }
    setRooms((prev) => {
      const kept = new Map(prev.map((room) => [room.roomId, room]));
      return result.rooms.map((room) => {
        const previous = kept.get(room.roomId);
        return {
          ...room,
          peerName: room.peerName?.trim() || previous?.peerName || null,
          peerUserId: room.peerUserId?.trim() || previous?.peerUserId || null,
        };
      });
    });
    refreshUnreadCount();
  }, [refreshUnreadCount, t]);

  const loadMembers = React.useCallback(
    async (targetRoomId: string) => {
      const generation = ++membersRequestGenerationRef.current;
      setMembersLoading(true);
      const result = await listChatMembersAction(targetRoomId);
      if (
        generation !== membersRequestGenerationRef.current
        || currentRoomIdRef.current !== targetRoomId
      ) {
        return;
      }
      setMembersLoading(false);
      if (!result.ok) {
        setMembers([]);
        setMembersRoomId(null);
        appToast.error(resolveChatError(t, result.error));
        return;
      }
      setMembers(result.members);
      setMembersRoomId(targetRoomId);
      const other = result.members.find((member) => member.userId !== userId);
      const name = other?.displayName.trim();
      if (!name) return;
      setRooms((prev) =>
        prev.map((room) =>
          room.roomId === targetRoomId
            ? {
                ...room,
                peerName: room.peerName?.trim() || name,
                peerUserId: room.peerUserId || other?.userId || null,
              }
            : room,
        ),
      );
    },
    [t, userId],
  );

  const loadMessages = React.useCallback(
    async (targetRoomId: string, opts?: { silent?: boolean }) => {
      if (!opts?.silent) setMessagesLoading(true);
      const result = await listChatMessagesAction(targetRoomId);
      if (!opts?.silent) setMessagesLoading(false);
      if (!result.ok) {
        appToast.error(resolveChatError(t, result.error));
        return;
      }
      setMessages(result.messages);
      void markChatReadAction(targetRoomId).then(() => {
        refreshUnreadCount();
        if (!opts?.silent) void loadRooms({ silent: true });
      });
    },
    [loadRooms, refreshUnreadCount, t],
  );

  React.useEffect(() => {
    if (!open) return;
    void loadRooms();
  }, [loadRooms, open]);

  React.useEffect(() => {
    if (!open || !roomId) {
      setMessages([]);
      setMembers([]);
      return;
    }
    void loadMessages(roomId);
  }, [loadMessages, open, roomId]);

  React.useEffect(() => {
    if (!open || !roomId) {
      membersRequestGenerationRef.current += 1;
      setMembers([]);
      setMembersRoomId(null);
      setMembersLoading(false);
      return;
    }
    setMembers([]);
    setMembersRoomId(null);
    setMembersLoading(true);
    void loadMembers(roomId);
  }, [loadMembers, open, roomId]);

  React.useEffect(() => {
    if (!open || !roomId) return;
    const interval = window.setInterval(() => {
      void loadMessages(roomId, { silent: true });
    }, INTERNAL_CHAT_MESSAGE_POLL_MS);
    return () => window.clearInterval(interval);
  }, [loadMessages, open, roomId]);

  const closeCallDialog = React.useCallback(() => {
    callStartGenerationRef.current += 1;
    callDialogRef.current = null;
    setCallDialogMode(null);
  }, []);

  React.useEffect(() => {
    if (callSession) {
      closeCallDialog();
    }
  }, [callSession, closeCallDialog]);

  React.useEffect(() => {
    const dialog = callDialogRef.current;
    if (dialog && dialog.roomId !== roomId) {
      closeCallDialog();
    }
  }, [closeCallDialog, roomId]);

  function closePicker() {
    setPickerMode(null);
    setCandidates(null);
    setGroupTitle("");
    setGroupMemberIds([]);
  }

  async function openPicker(mode: ChatPickerMode) {
    if (mode === "add-member" && !roomId) return;
    setPickerBusy(true);
    setCandidates(null);
    setPickerMode(mode);
    if (mode === "group") {
      setGroupTitle("");
      setGroupMemberIds([]);
    }
    const result =
      mode === "add-member" && roomId
        ? await listChatCandidatesAction(roomId)
        : await listChatCandidatesAction();
    setPickerBusy(false);
    if (!result.ok) {
      appToast.error(resolveChatError(t, result.error));
      closePicker();
      return;
    }
    setCandidates(result.candidates);
  }

  async function addGroupMember(otherUserId: string) {
    if (!roomId) return;
    setPickerBusy(true);
    const result = await addChatMemberAction(roomId, otherUserId);
    setPickerBusy(false);
    if (!result.ok) {
      appToast.error(resolveChatError(t, result.error));
      return;
    }
    closePicker();
    void loadMembers(roomId);
    void loadRooms();
  }

  async function removeGroupMember(memberUserId: string) {
    if (!roomId) return;
    setPickerBusy(true);
    const result = await removeChatMemberAction(roomId, memberUserId);
    setPickerBusy(false);
    if (!result.ok) {
      appToast.error(resolveChatError(t, result.error));
      return;
    }
    void loadMembers(roomId);
    void loadRooms();
  }

  async function startDm(otherUserId: string) {
    setPickerBusy(true);
    const result = await ensureDmAction(otherUserId);
    setPickerBusy(false);
    if (!result.ok) {
      appToast.error(resolveChatError(t, result.error));
      return;
    }
    closePicker();
    if (result.id) {
      setRoomId(result.id);
      void loadRooms();
    }
  }

  async function createGroup() {
    const title = groupTitle.trim();
    if (!title || groupMemberIds.length === 0) {
      appToast.error(resolveChatError(t, "empty"));
      return;
    }
    setPickerBusy(true);
    const result = await createGroupAction(title, groupMemberIds);
    setPickerBusy(false);
    if (!result.ok) {
      appToast.error(resolveChatError(t, result.error));
      return;
    }
    closePicker();
    if (result.id) {
      setRoomId(result.id);
      void loadRooms();
    }
  }

  function openCallDialog(mode: "audio" | "video") {
    const membersCurrent =
      membersRoomId === roomId && !membersLoading;
    if (
      !roomId
      || !activeRoom
      || !callsReady
      || !membersCurrent
      || callSessionRef.current
      || callStartPendingRef.current
    ) {
      return;
    }
    const generation = ++callStartGenerationRef.current;
    callDialogRef.current = { roomId, mode, generation };
    setCallDialogMode(mode);
  }

  async function startCall(selection: CallStartSelection) {
    const dialog = callDialogRef.current;
    const targetRoomId = dialog?.roomId ?? null;
    const generation = dialog?.generation ?? -1;
    if (
      !targetRoomId
      || !activeRoom
      || !callsReady
      || dialog?.mode !== selection.mediaMode
      || currentRoomIdRef.current !== targetRoomId
      || membersRoomId !== targetRoomId
      || membersLoading
      || callSessionRef.current
      || callStartPendingRef.current
    ) {
      return;
    }

    callStartPendingRef.current = true;
    setCallStartPending(true);
    try {
      if (callSessionRef.current) return;
      const result = await startChatCallAction(targetRoomId, selection.mediaMode);
      if (!result.ok) {
        appToast.error(resolveCallStartError(t, result.error));
        return;
      }

      const stale =
        callSessionRef.current !== null
        || generation !== callStartGenerationRef.current
        || currentRoomIdRef.current !== targetRoomId
        || callDialogRef.current?.generation !== generation
        || callDialogRef.current?.roomId !== targetRoomId;
      if (stale) {
        try {
          await endChatCallForAllAction(result.call.callId);
        } catch {
          // Best effort: the stale local start must never replace the active session.
        }
        appToast.error(resolveCallStartBusy(t));
        return;
      }

      const nextSession = {
        call: result.call,
        url: result.livekitUrl,
        token: result.token,
        devices: {
          microphoneDeviceId: selection.microphoneDeviceId,
          cameraDeviceId: selection.cameraDeviceId,
        },
      };
      callSessionRef.current = nextSession;
      setCallSession(nextSession);
      closeCallDialog();
    } catch {
      appToast.error(resolveCallStartError(t));
    } finally {
      callStartPendingRef.current = false;
      setCallStartPending(false);
    }
  }

  async function sendMessage() {
    if (!roomId || !draft.trim() || sending) return;
    setSending(true);
    const result = await sendChatMessageAction(roomId, draft);
    setSending(false);
    if (!result.ok) {
      appToast.error(resolveChatError(t, result.error));
      return;
    }
    setDraft("");
    void loadMessages(roomId);
    void loadRooms();
  }

  async function toggleReaction(messageId: string, emoji: string) {
    const result = await toggleChatReactionAction(messageId, emoji);
    if (!result.ok) {
      appToast.error(resolveChatError(t, result.error));
      return;
    }
    if (roomId) void loadMessages(roomId, { silent: true });
  }

  function toggleGroupMember(userIdToToggle: string) {
    setGroupMemberIds((prev) =>
      prev.includes(userIdToToggle)
        ? prev.filter((id) => id !== userIdToToggle)
        : [...prev, userIdToToggle],
    );
  }

  function toggleExpanded() {
    setExpanded((prev) => {
      const next = !prev;
      saveInternalChatUiState(userId, { expanded: next });
      return next;
    });
  }

  function togglePinActiveRoom() {
    if (!roomId) return;
    setPinnedRoomIds((prev) => {
      const next = prev.includes(roomId)
        ? prev.filter((id) => id !== roomId)
        : [...prev, roomId];
      saveInternalChatUiState(userId, { pinnedRoomIds: next });
      return next;
    });
  }

  async function confirmLeaveRoom() {
    if (!roomId) return;
    setLeaving(true);
    const leftRoomId = roomId;
    const result = await leaveChatRoomAction(leftRoomId);
    setLeaving(false);
    if (!result.ok) {
      appToast.error(resolveChatError(t, result.error));
      return;
    }
    setLeaveConfirmOpen(false);
    setPinnedRoomIds((prev) => {
      const next = prev.filter((id) => id !== leftRoomId);
      saveInternalChatUiState(userId, { pinnedRoomIds: next });
      return next;
    });
    setRoomId(null);
    setMessages([]);
    setMembers([]);
    void loadRooms();
  }

  const saveCompactPosition = React.useCallback(
    (position: { x: number; y: number }) => {
      setSavedCompactPos(position);
      saveInternalChatUiState(userId, { compactX: position.x, compactY: position.y });
    },
    [userId],
  );

  const saveCompactSize = React.useCallback(
    (size: AiChatPanelSize) => {
      setSavedCompactSize(size);
      saveInternalChatUiState(userId, { compactW: size.width, compactH: size.height });
    },
    [userId],
  );

  const shellBounds = useAiChatShellBounds(open && mounted);
  const shellMargin = isMobile ? AI_CHAT_MOBILE_MARGIN_PX : 16;

  const baseCompactSize = React.useMemo(() => {
    const max = clampPanelSize(
      INTERNAL_CHAT_PANEL_WIDTH_PX,
      INTERNAL_CHAT_COMPACT_DEFAULT_HEIGHT_PX,
      shellBounds,
      shellMargin,
      INTERNAL_CHAT_PANEL_MIN_SIZE,
    );
    if (!savedCompactSize) {
      if (isMobile) {
        return clampPanelSize(
          shellBounds.width - shellMargin * 2,
          Math.round(shellBounds.height * 0.55),
          shellBounds,
          shellMargin,
          INTERNAL_CHAT_PANEL_MIN_SIZE,
        );
      }
      return max;
    }
    return clampPanelSize(
      savedCompactSize.width,
      savedCompactSize.height,
      shellBounds,
      shellMargin,
      INTERNAL_CHAT_PANEL_MIN_SIZE,
    );
  }, [isMobile, savedCompactSize, shellBounds, shellMargin]);

  const [liveSize, setLiveSize] = React.useState<AiChatPanelSize | null>(null);
  const compactPanelSize = liveSize ?? baseCompactSize;

  React.useEffect(() => {
    if (!liveSize || !savedCompactSize) return;
    if (
      liveSize.width === savedCompactSize.width &&
      liveSize.height === savedCompactSize.height
    ) {
      setLiveSize(null);
    }
  }, [liveSize, savedCompactSize]);

  const drag = useDraggablePanel({
    enabled: open && !expanded && !isMobile,
    bounds: shellBounds,
    panelWidth: compactPanelSize.width,
    panelHeight: compactPanelSize.height,
    savedPosition: savedCompactPos,
    onPositionChange: saveCompactPosition,
    isMobile,
  });

  const compactPosition = React.useMemo(
    () =>
      drag.position ??
      defaultCompactPosition(
        compactPanelSize.width,
        compactPanelSize.height,
        shellBounds,
        isMobile,
      ),
    [drag.position, compactPanelSize.height, compactPanelSize.width, isMobile, shellBounds],
  );

  const resize = useResizablePanel({
    enabled: open && !expanded && !isMobile,
    bounds: shellBounds,
    size: compactPanelSize,
    position: compactPosition,
    onSizeChange: setLiveSize,
    margin: shellMargin,
    minSize: INTERNAL_CHAT_PANEL_MIN_SIZE,
  });

  const finishResize = React.useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      resize.onResizePointerUp(event);
      const next = liveSize ?? baseCompactSize;
      saveCompactSize(next);
    },
    [baseCompactSize, liveSize, resize, saveCompactSize],
  );

  const showThread = Boolean(roomId) && (!isMobile || (roomId && !pickerMode));
  const showList = !isMobile || !roomId || Boolean(pickerMode);
  const otherAuthorName =
    messages.find((message) => message.authorId !== userId)?.authorName ??
    members.find((member) => member.userId !== userId)?.displayName ??
    null;
  const activeRoomLabel = activeRoom
    ? roomLabel(activeRoom, { otherAuthorName })
    : t("dashboard.internalChat.title");

  const callAudioLabel = t("dashboard.internalChat.call.audioAria");
  const callVideoLabel = t("dashboard.internalChat.call.videoAria");
  const callDisabledTitle = React.useMemo(() => {
    if (callsReady) return null;
    const failureKind =
      callsHealth?.configured === false ? "livekit_unconfigured" : "livekit_unreachable";
    const key = livekitFailureI18nKey(failureKind);
    const translated = t(key);
    if (translated !== key) return translated;
    return failureKind === "livekit_unconfigured"
      ? "Anrufe sind nicht konfiguriert."
      : "Medienserver nicht erreichbar.";
  }, [callsHealth?.configured, callsReady, t]);
  const membersCurrent =
    roomId !== null
    && membersRoomId === roomId
    && !membersLoading;
  const callEntryDisabled =
    !callsReady
    || !membersCurrent
    || callSession !== null
    || callStartPending;
  const callMemberCount = Math.max(
    membersCurrent ? members.length : 0,
    activeRoom?.kind === "dm" ? 2 : 1,
  );

  if (!open || !mounted) return null;

  const fillStage = isMobile || expanded;

  const shellClass = cn(
    "z-50 flex flex-col overflow-hidden",
    isMobile
      ? cn("fixed bg-[var(--shell-main-bg)]", MOBILE_OVERLAY_SAFE_AREA_CLASS, MOBILE_OVERLAY_CHROME_FLUSH_CLASS)
      : expanded
        ? "fixed px-4 py-4 sm:px-6 sm:py-6 lg:px-8 xl:px-10"
        : "fixed rounded-3xl border border-border/80 bg-background text-foreground shadow-2xl group/panel",
    !fillStage && resize.isResizing && "select-none",
  );

  const shellStyle: React.CSSProperties = isMobile
    ? fillChatStageShellStyle(shellBounds)
    : fillStage
    ? {
        top: shellBounds.top,
        left: shellBounds.left,
        width: Math.max(shellBounds.width, 320),
        height: Math.max(shellBounds.height, 320),
        maxHeight: Math.max(shellBounds.height, 320),
      }
    : {
        left: compactPosition.x,
        top: compactPosition.y,
        width: compactPanelSize.width,
        height: compactPanelSize.height,
        minWidth: INTERNAL_CHAT_PANEL_MIN_WIDTH_PX,
        minHeight: INTERNAL_CHAT_PANEL_MIN_HEIGHT_PX,
        maxWidth: `calc(100vw - ${shellMargin * 2}px)`,
        maxHeight: `calc(100dvh - ${shellBounds.top + shellMargin}px)`,
      };

  const panelClass = isMobile
    ? "flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--shell-main-bg)]"
    : expanded
      ? "flex min-h-0 flex-1 overflow-hidden rounded-3xl border border-border/80 bg-background text-foreground shadow-2xl"
      : "flex min-h-0 flex-1 flex-col overflow-hidden";

  const headerActions = (
    <>
      <ChatSurfaceIconButton
        data-no-drag
        type="button"
        aria-label={t("dashboard.internalChat.newDm")}
        title={t("dashboard.internalChat.newDm")}
        onClick={() => void openPicker("dm")}
      >
        <MessageSquarePlus aria-hidden="true" />
      </ChatSurfaceIconButton>
      <ChatSurfaceIconButton
        data-no-drag
        type="button"
        aria-label={t("dashboard.internalChat.newGroup")}
        title={t("dashboard.internalChat.newGroup")}
        onClick={() => void openPicker("group")}
      >
        <Users aria-hidden="true" />
      </ChatSurfaceIconButton>
      <ChatSurfaceIconButton
        data-no-drag
        aria-label={roomPinned ? t("dashboard.internalChat.unpin") : t("dashboard.internalChat.pin")}
        title={roomPinned ? t("dashboard.internalChat.unpin") : t("dashboard.internalChat.pin")}
        disabled={!roomId}
        onClick={togglePinActiveRoom}
      >
        {roomPinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
      </ChatSurfaceIconButton>
      <ChatSurfaceIconButton
        data-no-drag
        aria-label={t("dashboard.internalChat.leave")}
        title={t("dashboard.internalChat.leave")}
        disabled={!roomId}
        onClick={() => setLeaveConfirmOpen(true)}
      >
        <Trash2 aria-hidden="true" />
      </ChatSurfaceIconButton>
      {!isMobile ? (
        <ChatSurfaceIconButton
          data-no-drag
          aria-label={
            expanded ? t("dashboard.internalChat.shrink") : t("dashboard.internalChat.expand")
          }
          title={
            expanded ? t("dashboard.internalChat.shrink") : t("dashboard.internalChat.expand")
          }
          onClick={toggleExpanded}
        >
          {expanded ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
        </ChatSurfaceIconButton>
      ) : null}
      <CloseButton
        data-no-drag
        aria-label={t("dashboard.internalChat.close")}
        title={t("dashboard.internalChat.close")}
        onClick={() => setOpen(false)}
        className="size-8"
      />
    </>
  );

  const roomListAside = (
    <aside
      className={cn(
        "flex min-h-0 flex-col border-border",
        isMobile ? "w-full" : expanded ? "w-[300px] shrink-0 border-r" : "w-[240px] shrink-0 border-r",
      )}
    >
      {pickerMode ? (
        <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
          {(isMobile || pickerMode) && (
            <BackButton aria-label={t("dashboard.internalChat.back")} onClick={closePicker} />
          )}
          <p className="truncate text-sm font-medium">
            {pickerMode === "dm"
              ? t("dashboard.internalChat.newDm")
              : pickerMode === "group"
                ? t("dashboard.internalChat.newGroup")
                : t("dashboard.internalChat.addMember")}
          </p>
        </div>
      ) : null}
      {pickerMode ? (
        <div className="flex min-h-0 flex-1 flex-col" data-testid="internal-chat-picker">
          {pickerMode === "group" ? (
            <div className="flex shrink-0 flex-col gap-2 border-b px-3 py-2">
              <Label htmlFor="internal-chat-group-title">
                {t("dashboard.internalChat.groupName")}
              </Label>
              <Input
                id="internal-chat-group-title"
                value={groupTitle}
                onChange={(event) => setGroupTitle(event.target.value)}
              />
            </div>
          ) : null}
          <ScrollArea className="min-h-0 flex-1">
            {candidates == null || pickerBusy ? (
              <div className="flex justify-center p-4">
                <Spinner />
              </div>
            ) : candidates.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">
                {t("dashboard.internalChat.emptyRooms")}
              </p>
            ) : pickerMode === "group" ? (
              candidates.map((candidate) => (
                <label
                  key={candidate.userId}
                  className="flex w-full cursor-pointer items-center gap-2 border-b px-3 py-2 text-sm hover:bg-muted/50"
                >
                  <Checkbox
                    checked={groupMemberIds.includes(candidate.userId)}
                    onCheckedChange={() => toggleGroupMember(candidate.userId)}
                  />
                  <span aria-hidden="true" className="shrink-0">
                    <ChatUserMessageAvatar
                      userId={candidate.userId}
                      name={candidate.displayName}
                      className="size-9 shrink-0"
                    />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{candidate.displayName}</span>
                </label>
              ))
            ) : (
              candidates.map((candidate) => (
                <button
                  key={candidate.userId}
                  type="button"
                  className="flex w-full items-center gap-2 border-b px-3 py-2 text-left text-sm hover:bg-muted/50"
                  disabled={pickerBusy}
                  onClick={() =>
                    void (pickerMode === "add-member"
                      ? addGroupMember(candidate.userId)
                      : startDm(candidate.userId))
                  }
                >
                  <span aria-hidden="true" className="shrink-0">
                    <ChatUserMessageAvatar
                      userId={candidate.userId}
                      name={candidate.displayName}
                      className="size-9 shrink-0"
                    />
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {candidate.displayName}
                  </span>
                </button>
              ))
            )}
          </ScrollArea>
          {pickerMode === "group" ? (
            <div className="flex shrink-0 gap-2 border-t p-2">
              <Button type="button" variant="outline" size="sm" className="flex-1" onClick={closePicker}>
                {t("common.cancel")}
              </Button>
              <Button
                type="button"
                size="sm"
                className="flex-1"
                onClick={() => void createGroup()}
                disabled={pickerBusy}
              >
                {t("dashboard.internalChat.newGroup")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <ScrollArea className="min-h-0 flex-1" data-testid="internal-chat-room-list">
          {roomsLoading ? (
            <div className="flex justify-center p-4">
              <Spinner />
            </div>
          ) : sortedRooms.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">
              {t("dashboard.internalChat.emptyRooms")}
            </p>
          ) : (
            sortedRooms.map((room) => {
              const label = roomLabel(room);
              return (
                <button
                  key={room.roomId}
                  type="button"
                  className={cn(
                    "flex w-full items-center gap-2 border-b px-3 py-2 text-left text-sm hover:bg-muted/50",
                    roomId === room.roomId && "bg-muted/60",
                  )}
                  onClick={() => setRoomId(room.roomId)}
                >
                  <ChatRoomListAvatar room={room} label={label} />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {label}
                    {pinnedRoomIds.includes(room.roomId) ? " ★" : ""}
                  </span>
                  {room.unread ? (
                    <span className="size-2 shrink-0 rounded-full bg-primary" />
                  ) : null}
                </button>
              );
            })
          )}
        </ScrollArea>
      )}
    </aside>
  );

  const panel = (
    <div
      className={shellClass}
      style={shellStyle}
      role="dialog"
      aria-label={t("dashboard.internalChat.title")}
      data-testid="internal-chat-panel"
    >
      {!expanded && !isMobile ? (
        <InternalChatResizeHandles
          isMobile={isMobile}
          isResizing={resize.isResizing}
          onEastPointerDown={resize.onEastPointerDown}
          onSouthPointerDown={resize.onSouthPointerDown}
          onSouthEastPointerDown={resize.onSouthEastPointerDown}
          onResizePointerMove={resize.onResizePointerMove}
          onResizePointerUp={finishResize}
          onResizePointerCancel={finishResize}
          resizeWidth={t("dashboard.internalChat.resizeWidth")}
          resizeHeight={t("dashboard.internalChat.resizeHeight")}
          resizeCorner={t("dashboard.internalChat.resizeCorner")}
        />
      ) : null}
      <div className={panelClass}>
        {isMobile && showList && !showThread ? (
          <ChatSurfaceHeader
            title={t("dashboard.internalChat.title")}
            subtitle={t("dashboard.internalChat.headerSubtitle")}
            dragProps={{
              enabled: !expanded,
              isDragging: drag.isDragging,
              hint: t("dashboard.internalChat.dragHint"),
              onPointerDown: drag.onDragHandlePointerDown,
              onPointerMove: drag.onDragHandlePointerMove,
              onPointerUp: drag.onDragHandlePointerUp,
              onPointerCancel: drag.onDragHandlePointerCancel,
            }}
            actions={headerActions}
          />
        ) : null}
        <div className="flex min-h-0 flex-1">
          {showList ? roomListAside : null}

          {showThread && roomId ? (
            <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
              <ChatSurface>
                <ChatSurfaceHeader
                  title={
                    <span className="flex min-w-0 items-center gap-2">
                      {isMobile ? (
                        <BackButton
                          aria-label={t("dashboard.internalChat.back")}
                          onClick={() => {
                            if (pickerMode) closePicker();
                            else setRoomId(null);
                          }}
                        />
                      ) : null}
                      <span className="truncate">{activeRoomLabel}</span>
                    </span>
                  }
                  subtitle={t("dashboard.internalChat.headerSubtitle")}
                  dragProps={{
                    enabled: !expanded,
                    isDragging: drag.isDragging,
                    hint: t("dashboard.internalChat.dragHint"),
                    onPointerDown: drag.onDragHandlePointerDown,
                    onPointerMove: drag.onDragHandlePointerMove,
                    onPointerUp: drag.onDragHandlePointerUp,
                    onPointerCancel: drag.onDragHandlePointerCancel,
                  }}
                  actions={headerActions}
                />

                {activeRoom?.kind === "group" && !pickerMode ? (
                  <div
                    className="flex shrink-0 flex-wrap items-center gap-1 border-b px-3 py-2"
                    data-testid="internal-chat-group-members"
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={pickerBusy}
                      onClick={() => void openPicker("add-member")}
                    >
                      {t("dashboard.internalChat.addMember")}
                    </Button>
                    {membersLoading && members.length === 0 ? (
                      <Spinner />
                    ) : (
                      members.map((member) => (
                        <span
                          key={member.userId}
                          className="inline-flex items-center gap-1 rounded-[3px] bg-muted px-2 py-0.5 text-xs"
                        >
                          <span className="max-w-[140px] truncate">{member.displayName}</span>
                          {member.userId !== userId ? (
                            <button
                              type="button"
                              className="rounded-full p-0.5 hover:bg-background/60"
                              aria-label={t("dashboard.internalChat.removeMember")}
                              disabled={pickerBusy}
                              onClick={() => void removeGroupMember(member.userId)}
                            >
                              <X className="size-3" />
                            </button>
                          ) : null}
                        </span>
                      ))
                    )}
                  </div>
                ) : null}

                <ChatSurfaceBody data-testid="internal-chat-thread">
                  {messagesLoading && messages.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center p-4">
                      <Spinner />
                    </div>
                  ) : messages.length === 0 ? (
                    <ChatSurfaceEmpty
                      title={t("dashboard.internalChat.emptyGreeting")}
                      description={t("dashboard.internalChat.emptyHint")}
                    />
                  ) : (
                    <MessageScrollerProvider
                      autoScroll
                      defaultScrollPosition="last-anchor"
                      scrollPreviousItemPeek={64}
                    >
                      <MessageScrollerRoot className="min-h-0 flex-1">
                        <MessageScrollerViewport>
                          <MessageScrollerContent className="gap-6 px-4 pt-4 pb-16">
                            {messages.map((message) => {
                              const own = message.authorId === userId;
                              const align = own ? "end" : "start";
                              const isGroupChat = activeRoom?.kind === "group";
                              return (
                                <MessageScrollerItem
                                  key={message.id}
                                  messageId={message.id}
                                  scrollAnchor={own}
                                >
                                  <Message align={align}>
                                    <MessageAvatar>
                                      <ChatUserMessageAvatar
                                        userId={message.authorId}
                                        name={message.authorName}
                                        avatarUrl={own ? userAvatarUrl : null}
                                      />
                                    </MessageAvatar>
                                    <MessageContent>
                                      {!own ? (
                                        <MessageHeader>{message.authorName}</MessageHeader>
                                      ) : null}
                                      <Bubble
                                        variant={
                                          message.kind === "call_event"
                                            ? "muted"
                                            : own
                                              ? "default"
                                              : "secondary"
                                        }
                                        align={align}
                                      >
                                        <BubbleContent>
                                          <span className="whitespace-pre-wrap wrap-break-word">
                                            {message.kind === "call_event"
                                              ? resolveCallEventLine(t, message.body)
                                              : message.body}
                                          </span>
                                        </BubbleContent>
                                        <ChatMessageReactions
                                          messageId={message.id}
                                          reactions={message.reactions}
                                          isGroupChat={isGroupChat}
                                          onToggle={(messageId, emoji) => {
                                            void toggleReaction(messageId, emoji);
                                          }}
                                        />
                                      </Bubble>
                                      <MessageFooter>
                                        <time dateTime={message.createdAt}>
                                          {format.time(message.createdAt)}
                                        </time>
                                        {own && message.seen ? (
                                          <Check
                                            className="size-3 opacity-80"
                                            aria-label="Gelesen"
                                            data-testid="chat-seen-marker"
                                          />
                                        ) : null}
                                      </MessageFooter>
                                    </MessageContent>
                                  </Message>
                                </MessageScrollerItem>
                              );
                            })}
                          </MessageScrollerContent>
                        </MessageScrollerViewport>
                        <MessageScrollerButton />
                      </MessageScrollerRoot>
                    </MessageScrollerProvider>
                  )}
                </ChatSurfaceBody>
                <ChatSurfaceComposer
                  value={draft}
                  onValueChange={setDraft}
                  onSubmit={() => void sendMessage()}
                  placeholder={t("dashboard.internalChat.placeholder")}
                  disabled={sending}
                  sendLabel={t("dashboard.internalChat.send")}
                  data-testid="internal-chat-composer"
                  leading={false}
                  trailing={
                    activeRoom ? (
                      <>
                        <ChatSurfaceIconButton
                          type="button"
                          data-testid="internal-chat-call-audio"
                          aria-label={callAudioLabel}
                          title={callDisabledTitle ?? callAudioLabel}
                          disabled={callEntryDisabled}
                          onClick={() => openCallDialog("audio")}
                        >
                          <Mic aria-hidden="true" />
                        </ChatSurfaceIconButton>
                        <ChatSurfaceIconButton
                          type="button"
                          data-testid="internal-chat-call-video"
                          aria-label={callVideoLabel}
                          title={callDisabledTitle ?? callVideoLabel}
                          disabled={callEntryDisabled}
                          onClick={() => openCallDialog("video")}
                        >
                          <Video aria-hidden="true" />
                        </ChatSurfaceIconButton>
                      </>
                    ) : null
                  }
                />
              </ChatSurface>
            </section>
          ) : !isMobile ? (
            <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
              <ChatSurface>
                <ChatSurfaceHeader
                  title={t("dashboard.internalChat.title")}
                  subtitle={t("dashboard.internalChat.headerSubtitle")}
                  dragProps={{
                    enabled: !expanded,
                    isDragging: drag.isDragging,
                    hint: t("dashboard.internalChat.dragHint"),
                    onPointerDown: drag.onDragHandlePointerDown,
                    onPointerMove: drag.onDragHandlePointerMove,
                    onPointerUp: drag.onDragHandlePointerUp,
                    onPointerCancel: drag.onDragHandlePointerCancel,
                  }}
                  actions={headerActions}
                />
                <ChatSurfaceBody>
                  <ChatSurfaceEmpty
                    title={t("dashboard.internalChat.emptyGreeting")}
                    description={t("dashboard.internalChat.emptyRooms")}
                  />
                </ChatSurfaceBody>
              </ChatSurface>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );

  return createPortal(
    <>
      {expanded && !isMobile ? (
        <div
          className="fixed inset-0 z-40 bg-black/10 supports-backdrop-filter:backdrop-blur-sm"
          aria-hidden="true"
        />
      ) : null}
      {panel}
      <CallStartDialog
        open={callDialogMode !== null}
        roomName={activeRoomLabel}
        memberCount={callMemberCount}
        initialMode={callDialogMode ?? "audio"}
        pending={callStartPending}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            closeCallDialog();
          }
        }}
        onStart={(selection) => {
          void startCall(selection);
        }}
      />
      <AlertDialog open={leaveConfirmOpen} onOpenChange={setLeaveConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("dashboard.internalChat.leaveConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("dashboard.internalChat.leaveConfirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={leaving}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={leaving}
              onClick={(event) => {
                event.preventDefault();
                void confirmLeaveRoom();
              }}
            >
              {t("dashboard.internalChat.leaveConfirmAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>,
    document.body,
  );
}

function InternalChatResizeHandles({
  isMobile,
  isResizing,
  onEastPointerDown,
  onSouthPointerDown,
  onSouthEastPointerDown,
  onResizePointerMove,
  onResizePointerUp,
  onResizePointerCancel,
  resizeWidth,
  resizeHeight,
  resizeCorner,
}: {
  isMobile: boolean;
  isResizing: boolean;
  onEastPointerDown: (event: React.PointerEvent<HTMLElement>) => void;
  onSouthPointerDown: (event: React.PointerEvent<HTMLElement>) => void;
  onSouthEastPointerDown: (event: React.PointerEvent<HTMLElement>) => void;
  onResizePointerMove: (event: React.PointerEvent<HTMLElement>) => void;
  onResizePointerUp: (event: React.PointerEvent<HTMLElement>) => void;
  onResizePointerCancel: (event: React.PointerEvent<HTMLElement>) => void;
  resizeWidth: string;
  resizeHeight: string;
  resizeCorner: string;
}) {
  const hit = isMobile ? "min-h-11 min-w-11" : "min-h-5 min-w-5";
  const edgeHit = isMobile ? (isResizing ? "opacity-100" : "opacity-0") : "opacity-0 hover:opacity-100";
  const shared =
    "absolute z-10 touch-none bg-transparent transition-opacity group-hover/panel:opacity-100 focus-visible:opacity-100";

  return (
    <>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={resizeWidth}
        title={resizeWidth}
        className={cn(
          shared,
          edgeHit,
          hit,
          "right-0 top-10 bottom-10 flex w-3 cursor-ew-resize items-center justify-center",
          isResizing && "opacity-100",
        )}
        onPointerDown={onEastPointerDown}
        onPointerMove={onResizePointerMove}
        onPointerUp={onResizePointerUp}
        onPointerCancel={onResizePointerCancel}
      >
        <span
          className="pointer-events-none block h-10 w-1 rounded-full border border-border/70 bg-background/95 shadow-sm"
          aria-hidden="true"
        />
      </div>
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={resizeHeight}
        title={resizeHeight}
        className={cn(
          shared,
          edgeHit,
          hit,
          "bottom-0 left-10 right-10 flex h-5 cursor-ns-resize items-center justify-center",
          isResizing && "opacity-100",
        )}
        onPointerDown={onSouthPointerDown}
        onPointerMove={onResizePointerMove}
        onPointerUp={onResizePointerUp}
        onPointerCancel={onResizePointerCancel}
      >
        <span
          className="pointer-events-none block h-1 w-10 rounded-full border border-border/70 bg-background/95 shadow-sm"
          aria-hidden="true"
        />
      </div>
      <div
        role="separator"
        aria-label={resizeCorner}
        title={resizeCorner}
        className={cn(
          shared,
          isMobile ? "opacity-70" : "opacity-0 hover:opacity-100",
          hit,
          "bottom-0 right-0 cursor-nwse-resize rounded-br-xl",
          isResizing && "opacity-100",
        )}
        onPointerDown={onSouthEastPointerDown}
        onPointerMove={onResizePointerMove}
        onPointerUp={onResizePointerUp}
        onPointerCancel={onResizePointerCancel}
      >
        <span
          className="pointer-events-none absolute bottom-1.5 right-1.5 block size-2.5 rounded-sm border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)]"
          aria-hidden="true"
        />
      </div>
    </>
  );
}
