"use client";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";

/**
 * Schwebender, lokaler KI-Chat-Assistent (unten rechts) mit erweiterbarem Vollbild.
 *
 * - Spricht ausschliesslich /api/ai/chat an (server-seitig -> internes LLM).
 * - Streamt die Antwort Token fuer Token.
 * - Chat-Historie pro Benutzer (localStorage), max. 20 ungepinnte Chats.
 * - Angepinnte Chats bleiben dauerhaft erhalten.
 */

import React from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import {
  Maximize2,
  MessageSquarePlus,
  Mic,
  Minimize2,
  Pin,
  PinOff,
  RefreshCw,
  Send,
  Square,
  Trash2,
} from "lucide-react";

import { CloseButton } from "@/components/ui/close-button";
import { Button } from "@/components/ui/button";
import { AtlasMessageAvatar, ChatUserMessageAvatar } from "@/components/chat/ChatMessageAvatar";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import {
  Message,
  MessageAvatar,
  MessageContent,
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
import {
  ChatSurface,
  ChatSurfaceBody,
  ChatSurfaceComposer,
  ChatSurfaceEmpty,
  ChatSurfaceHeader,
  ChatSurfaceIconButton,
} from "@/components/chat/ChatSurface";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import {
  type ChatMessage,
  type ChatSession,
  type ChatStore,
  deleteChatSessionInStore,
  deriveSessionTitle,
  discardEmptyChatSessions,
  loadChatStore,
  loadChatUiState,
  saveChatOpen,
  saveChatStore,
  saveChatUiState,
  sortSessionsForDisplay,
  startNewChatInStore,
  uid,
  visibleChatSessions,
} from "@/lib/ai/ai-chat-storage";
import { extractEntityIdFromPath } from "@/lib/ai/atlas-page-context";
import { useT, useLocale } from "@/i18n/useT";
import { useSimplaveLayout } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { useDraggablePanel } from "@/lib/ai/use-draggable-panel";
import {
  AI_CHAT_MOBILE_MARGIN_PX,
  AI_CHAT_PANEL_MIN_HEIGHT_PX,
  AI_CHAT_PANEL_MIN_WIDTH_PX,
  clampPanelSize,
  defaultCompactSize,
  type AiChatPanelSize,
  defaultCompactPosition,
  fillChatStageShellStyle,
  useAiChatShellBounds,
} from "@/lib/ai/use-ai-chat-shell-bounds";
import {
  MOBILE_OVERLAY_CHROME_FLUSH_CLASS,
  MOBILE_OVERLAY_SAFE_AREA_CLASS,
} from "@/lib/ui/mobile-viewport";
import { useResizablePanel } from "@/lib/ai/use-resizable-panel";
import { appToast } from "@/lib/ui/app-toast";
import { shouldFillChatStage } from "@/lib/ui/simplave-breakpoints";
import { rememberToastSource } from "@/lib/notifications/live-toast-dedupe";
import { NOTIFICATION_SOURCE, OPEN_ATLAS_EVENT } from "@/lib/notifications/live-notification-diff";
import { useSpeechDictation, type SpeechDictationErrorCode } from "@/lib/ai/use-speech-dictation";
import { useAiChatBridgeOptional } from "@/lib/ai/ai-chat-bridge-context";
import type { FinanceRowAiContext } from "@/lib/finance/finance-row-ai-context";
import {
  deriveSessionTaskUi,
  fetchActiveDocumentTask,
  postDocumentTaskCancel,
  postDocumentTaskConfirm,
  postDocumentTaskContinuation,
  postDocumentTaskRoute,
  postDocumentTaskTurn,
} from "@/lib/ai/document-task-chat-client";
import type { DocumentTaskType, PickOption } from "@/lib/ai/document-task-types";
import { DOCUMENT_TASK_TYPE_LABELS } from "@/lib/ai/document-task-types";
import { AiTaskBadge } from "@/components/ai/task/AiTaskBadge";
import { AiTaskContinuationPrompt } from "@/components/ai/task/AiTaskContinuationPrompt";
import { AiTaskPickChips } from "@/components/ai/task/AiTaskPickChips";
import { AiTaskPreviewCard } from "@/components/ai/task/AiTaskPreviewCard";
import { MailHandoffCard } from "@/components/ai/task/MailHandoffCard";
import {
  extractCustomerNameFromPageContext,
  type DunningIntent,
} from "@/lib/ai/dunning-intent";
import type { AtlasTurnResult } from "@/lib/ai/atlas-orchestrator.server";
import { isLikelyDocumentTaskTopicChange } from "@/lib/ai/atlas-intent-heuristic";
import { getAtlasShortcut, type AtlasShortcutId } from "@/lib/ai/atlas-shortcuts";
import { AtlasShortcutMenu } from "@/components/ai/AtlasShortcutBar";
import type { GenerateDunningDraftResult } from "@/lib/ai/generate-dunning-draft";
import type { GenerateDocumentMailDraftResult } from "@/lib/ai/generate-document-mail-draft";
import type { MailHandoffPrepareInput } from "@/lib/ai/mail-prefill-types";
import type { ResolveDunningCustomerResult } from "@/lib/ai/resolve-dunning-customer.server";
import { followUpToSyntheticMessage, type AtlasFollowUpContext } from "@/lib/ai/atlas-follow-up";
import {
  mergeAtlasDialogPrefill,
  nextLastEntityLabel,
  resolveFollowUpDispatch,
  type AtlasSendableDocumentType,
} from "@/lib/ai/atlas-follow-up-dispatch";
import { useAtlasDialogOptional } from "@/components/ai/AtlasDialogProvider";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import { Stars03 } from "@/components/icons/duotone";

/** Exhaustiveness-Guard: TS meldet einen Fehler, sobald ein switch-Zweig fehlt. */
function assertNever(x: never): never {
  throw new Error(`Unerwarteter Fall: ${JSON.stringify(x)}`);
}

type Role = "user" | "assistant";

export type AiChatCopy = {
  openAria: string;
  navLabel: string;
  title: string;
  close: string;
  clear: string;
  newChat: string;
  history: string;
  expand: string;
  shrink: string;
  pin: string;
  unpin: string;
  deleteChat: string;
  placeholder: string;
  send: string;
  stop: string;
  empty: string;
  headerSubtitle: string;
  emptyGreeting: string;
  emptyHint: string;
  untitled: string;
  pinnedSection: string;
  recentSection: string;
  errorGeneric: string;
  noAnswer: string;
  enterHint: string;
  dictationStart: string;
  dictationStop: string;
  dictationErrorPermission: string;
  dictationErrorNetwork: string;
  dictationErrorMicrophone: string;
  dictationErrorStart: string;
  dictationErrorUnsupported: string;
  dictationErrorGeneric: string;
  thinking: string;
  thinkingLong: string;
  thinkingAria: string;
  dragHint: string;
  resizeWidth: string;
  resizeHeight: string;
  resizeCorner: string;
};

export function useAiChatCopy(): AiChatCopy {
  const t = useT();
  return {
    openAria: t("dashboard.aiAssistant.chat.openAria"),
    navLabel: t("dashboard.aiAssistant.chat.navLabel"),
    title: t("dashboard.aiAssistant.chat.title"),
    close: t("dashboard.aiAssistant.chat.close"),
    clear: t("dashboard.aiAssistant.chat.clear"),
    newChat: t("dashboard.aiAssistant.chat.newChat"),
    history: t("dashboard.aiAssistant.chat.history"),
    expand: t("dashboard.aiAssistant.chat.expand"),
    shrink: t("dashboard.aiAssistant.chat.shrink"),
    pin: t("dashboard.aiAssistant.chat.pin"),
    unpin: t("dashboard.aiAssistant.chat.unpin"),
    deleteChat: t("dashboard.aiAssistant.chat.deleteChat"),
    placeholder: t("dashboard.aiAssistant.chat.placeholder"),
    send: t("dashboard.aiAssistant.chat.send"),
    stop: t("dashboard.aiAssistant.chat.stop"),
    empty: t("dashboard.aiAssistant.chat.empty"),
    headerSubtitle: t("dashboard.aiAssistant.chat.headerSubtitle"),
    emptyGreeting: t("dashboard.aiAssistant.chat.emptyGreeting"),
    emptyHint: t("dashboard.aiAssistant.chat.emptyHint"),
    untitled: t("dashboard.aiAssistant.chat.untitled"),
    pinnedSection: t("dashboard.aiAssistant.chat.pinnedSection"),
    recentSection: t("dashboard.aiAssistant.chat.recentSection"),
    errorGeneric: t("dashboard.aiAssistant.chat.errorGeneric"),
    noAnswer: t("dashboard.aiAssistant.chat.noAnswer"),
    enterHint: t("dashboard.aiAssistant.chat.enterHint"),
    dictationStart: t("dashboard.aiAssistant.chat.dictationStart"),
    dictationStop: t("dashboard.aiAssistant.chat.dictationStop"),
    dictationErrorPermission: t("dashboard.aiAssistant.chat.dictationErrorPermission"),
    dictationErrorNetwork: t("dashboard.aiAssistant.chat.dictationErrorNetwork"),
    dictationErrorMicrophone: t("dashboard.aiAssistant.chat.dictationErrorMicrophone"),
    dictationErrorStart: t("dashboard.aiAssistant.chat.dictationErrorStart"),
    dictationErrorUnsupported: t("dashboard.aiAssistant.chat.dictationErrorUnsupported"),
    dictationErrorGeneric: t("dashboard.aiAssistant.chat.dictationErrorGeneric"),
    thinking: t("dashboard.aiAssistant.chat.thinking"),
    thinkingLong: t("dashboard.aiAssistant.chat.thinkingLong"),
    thinkingAria: t("dashboard.aiAssistant.chat.thinkingAria"),
    dragHint: t("dashboard.aiAssistant.chat.dragHint"),
    resizeWidth: t("dashboard.aiAssistant.chat.resizeWidth"),
    resizeHeight: t("dashboard.aiAssistant.chat.resizeHeight"),
    resizeCorner: t("dashboard.aiAssistant.chat.resizeCorner"),
  };
}

type AiChatWidgetProps = {
  userId: string;
  userAvatarUrl?: string | null;
  /** floating: schwebender Button · host: nur Panel (Trigger extern) */
  variant?: "floating" | "host";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function AiChatWidget({
  userId,
  userAvatarUrl,
  variant = "floating",
  open: openProp,
  onOpenChange: onOpenChangeProp,
}: AiChatWidgetProps) {
  const t = useAiChatCopy();
  const translate = useT();
  const atlasDialog = useAtlasDialogOptional();
  const pathname = usePathname();
  const router = useRouter();
  const [lastEntityLabel, setLastEntityLabel] = React.useState<string | null>(null);
  const locale = useLocale();
  const fillStage = shouldFillChatStage(useSimplaveLayout());
  const speechLang = locale.toLowerCase().startsWith("en") ? "en-US" : "de-DE";
  const isControlled = openProp !== undefined && onOpenChangeProp !== undefined;
  const isHost = variant === "host";

  const [internalOpen, setInternalOpen] = React.useState(false);
  const open = isControlled ? openProp : internalOpen;
  const setOpen = React.useCallback(
    (value: boolean | ((prev: boolean) => boolean)) => {
      if (isControlled) {
        const next = typeof value === "function" ? value(openProp!) : value;
        onOpenChangeProp!(next);
      } else {
        setInternalOpen(value);
      }
    },
    [isControlled, onOpenChangeProp, openProp],
  );
  const [savedCompactPos, setSavedCompactPos] = React.useState<{ x: number; y: number } | null>(
    null,
  );
  const [savedCompactSize, setSavedCompactSize] = React.useState<AiChatPanelSize | null>(null);
  const [store, setStore] = React.useState<ChatStore>(() => emptyStoreFallback());
  const [storeLoaded, setStoreLoaded] = React.useState(false);
  const mounted = useClientMounted();
  const [input, setInput] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [longWait, setLongWait] = React.useState(false);

  const openRef = React.useRef(open);
  React.useEffect(() => {
    openRef.current = open;
  }, [open]);

  React.useEffect(() => {
    const onOpenAtlas = () => setOpen(true);
    window.addEventListener(OPEN_ATLAS_EVENT, onOpenAtlas);
    return () => window.removeEventListener(OPEN_ATLAS_EVENT, onOpenAtlas);
  }, [setOpen]);

  const abortRef = React.useRef<AbortController | null>(null);
  const inputRef = React.useRef<HTMLTextAreaElement | null>(null);
  const chatHydratedRef = React.useRef(false);
  const sessionPageContextRef = React.useRef<Map<string, FinanceRowAiContext>>(new Map());
  const aiChatBridge = useAiChatBridgeOptional();

  const activeSession = React.useMemo(
    () => store.sessions.find((s) => s.id === store.activeSessionId) ?? store.sessions[0] ?? null,
    [store],
  );
  const messages = activeSession?.messages ?? [];
  const expanded = store.expanded;

  React.useEffect(() => {
    if (!mounted || chatHydratedRef.current) return;
    chatHydratedRef.current = true;
    try {
      const ui = loadChatUiState(userId);
      setStore(loadChatStore(userId));
      if (isControlled) {
        if (ui.open) onOpenChangeProp?.(true);
      } else {
        setInternalOpen((current) => current || ui.open);
      }
      if (ui.compactX != null && ui.compactY != null) {
        setSavedCompactPos({ x: ui.compactX, y: ui.compactY });
      }
      if (ui.compactW != null && ui.compactH != null) {
        setSavedCompactSize({ width: ui.compactW, height: ui.compactH });
      }
    } catch {
      setStore(emptyStoreFallback());
    } finally {
      setStoreLoaded(true);
    }
  }, [mounted, userId, isControlled, onOpenChangeProp]);

  React.useEffect(() => {
    if (!mounted || !storeLoaded) return;
    saveChatStore(userId, store);
  }, [mounted, storeLoaded, store, userId]);

  React.useEffect(() => {
    if (!mounted) return;
    saveChatOpen(userId, open);
  }, [mounted, open, userId]);

  React.useEffect(() => {
    if (open && !fillStage) inputRef.current?.focus();
  }, [open, store.activeSessionId, fillStage]);

  const patchStore = React.useCallback((updater: (prev: ChatStore) => ChatStore) => {
    setStore((prev) => updater(prev));
  }, []);

  React.useEffect(() => {
    if (open || !storeLoaded) return;
    patchStore(discardEmptyChatSessions);
  }, [open, storeLoaded, patchStore]);

  React.useEffect(() => {
    if (!open || !storeLoaded) return;
    const hasActive = store.sessions.some((s) => s.id === store.activeSessionId);
    if (hasActive) return;
    patchStore((prev) => startNewChatInStore(prev));
  }, [open, storeLoaded, store.activeSessionId, store.sessions, patchStore]);

  const updateActiveSession = React.useCallback(
    (patch: Partial<ChatSession> | ((session: ChatSession) => ChatSession)) => {
      if (!store.activeSessionId) return;
      patchStore((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== prev.activeSessionId) return s;
          return typeof patch === "function" ? patch(s) : { ...s, ...patch, updatedAt: Date.now() };
        }),
      }));
    },
    [patchStore, store.activeSessionId],
  );

  // Demo-Einbettung: Die Marketing-Site öffnet die KI-Kachel mit `?easyerpDemoAi=1`.
  // Dann Assistent automatisch (einmalig) öffnen und in den Vollbildmodus schalten.
  const demoAiAppliedRef = React.useRef(false);
  React.useEffect(() => {
    if (!mounted || !storeLoaded || demoAiAppliedRef.current) return;
    let wantsFullscreen = false;
    try {
      wantsFullscreen =
        new URLSearchParams(window.location.search).get("easyerpDemoAi") === "1";
    } catch {
      wantsFullscreen = false;
    }
    if (!wantsFullscreen) return;
    demoAiAppliedRef.current = true;
    setOpen(true);
    patchStore((prev) => (prev.expanded ? prev : { ...prev, expanded: true }));
  }, [mounted, storeLoaded, setOpen, patchStore]);

  const stop = React.useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
  }, []);

  React.useEffect(() => {
    if (!mounted || !storeLoaded || !activeSession?.id) return;
    void fetchActiveDocumentTask(activeSession.id).then((task) => {
      if (!task) return;
      patchStore((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== activeSession.id) return s;
          if (s.activeTaskId) return s;
          return {
            ...s,
            activeTaskId: task.id,
            taskMeta: { taskType: task.taskType, status: task.status },
          };
        }),
      }));
    });
  }, [mounted, storeLoaded, activeSession?.id, patchStore]);

  const applyTaskResponseToSession = React.useCallback(
    (
      sessionId: string,
      assistantId: string,
      content: string,
      result: Awaited<ReturnType<typeof postDocumentTaskRoute>>,
    ) => {
      const taskUi = deriveSessionTaskUi(result);
      patchStore((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          return {
            ...s,
            activeTaskId: taskUi.activeTaskId,
            taskMeta: taskUi.taskMeta,
            taskPickOptions: taskUi.pickOptions,
            taskPreview: taskUi.preview,
            taskShowConfirm: taskUi.showConfirm,
            taskContinuation: taskUi.continuation ?? s.taskContinuation,
            messages: s.messages.map((m) =>
              m.id === assistantId
                ? { ...m, content, taskPayload: result.taskPayload }
                : m,
            ),
            updatedAt: Date.now(),
          };
        }),
      }));
    },
    [patchStore],
  );

  const runTaskChatStream = React.useCallback(
    async (input: {
      sessionId: string;
      assistantId: string;
      trimmed: string;
      activeTaskId?: string | null;
      taskType?: DocumentTaskType;
      seedEntities?: import("@/lib/ai/document-task-types").ResolvedEntities;
      signal: AbortSignal;
    }): Promise<boolean> => {
      const result = input.activeTaskId
        ? await postDocumentTaskTurn({
            taskId: input.activeTaskId,
            message: input.trimmed,
            signal: input.signal,
          })
        : await postDocumentTaskRoute({
            chatSessionId: input.sessionId,
            message: input.trimmed,
            taskType: input.taskType,
            seedEntities: input.seedEntities,
            signal: input.signal,
          });

      if (result.useChat) return false;
      if (!result.ok) {
        applyTaskResponseToSession(
          input.sessionId,
          input.assistantId,
          result.message ?? result.error ?? t.errorGeneric,
          result,
        );
        return true;
      }

      applyTaskResponseToSession(
        input.sessionId,
        input.assistantId,
        result.assistantMessage ?? t.noAnswer,
        result,
      );
      return true;
    },
    [applyTaskResponseToSession, t.errorGeneric, t.noAnswer],
  );

  const resolveDunningError = React.useCallback(
    (code: string) => {
      const key = `dashboard.aiAssistant.dunning.errors.${code}`;
      const translated = translate(key);
      return translated === key ? translate("dashboard.aiAssistant.shared.errorPrefix", { error: code }) : translated;
    },
    [translate],
  );

  const runDunningHandoffFlow = React.useCallback(
    async (input: {
      sessionId: string;
      assistantId: string;
      intent: DunningIntent;
      pageContext?: FinanceRowAiContext;
    }): Promise<boolean> => {
      const patchAssistant = (content: string, mailHandoff?: MailHandoffPrepareInput) => {
        patchStore((prev) => ({
          ...prev,
          sessions: prev.sessions.map((s) => {
            if (s.id !== input.sessionId) return s;
            return {
              ...s,
              messages: s.messages.map((m) =>
                m.id === input.assistantId ? { ...m, content, mailHandoff } : m,
              ),
              updatedAt: Date.now(),
            };
          }),
        }));
      };

      const customerName =
        input.intent.customerName ??
        (input.pageContext ? extractCustomerNameFromPageContext(input.pageContext) : undefined);

      let customerId = input.intent.customerId;
      let resolvedName = customerName;

      if (!customerId) {
        if (!customerName) {
          patchAssistant(translate("dashboard.aiAssistant.chat.dunning.askCustomer"));
          return true;
        }

        const resolvedRes = await fetch("/api/ai/dunning/resolve-customer", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ customerName }),
        });
        const resolved = (await resolvedRes.json()) as ResolveDunningCustomerResult;
        if (!resolved.ok) {
          if (resolved.error === "ambiguous" && resolved.options?.length) {
            const labels = resolved.options
              .map((option) => (option.meta ? `${option.label} (${option.meta})` : option.label))
              .join(", ");
            patchAssistant(
              translate("dashboard.aiAssistant.chat.dunning.ambiguousCustomer", { options: labels }),
            );
            return true;
          }
          patchAssistant(
            translate("dashboard.aiAssistant.chat.dunning.customerNotFound", { name: customerName }),
          );
          return true;
        }

        customerId = resolved.customerId;
        resolvedName = resolved.customerName;
      }

      const level = input.intent.level ?? 1;
      const draftResRaw = await fetch("/api/ai/dunning/draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ customerId, level }),
      });
      const draftRes = (await draftResRaw.json()) as GenerateDunningDraftResult;
      if (!draftRes.ok) {
        patchAssistant(resolveDunningError(draftRes.error));
        return true;
      }

      patchAssistant(translate("dashboard.aiAssistant.chat.dunning.draftCreated"), {
        kind: "dunning",
        customerId,
        dunningLevel: level,
        draftId: draftRes.draftId,
        customerName: resolvedName ?? customerName ?? "Kunde",
      });
      return true;
    },
    [patchStore, resolveDunningError, translate],
  );

  const runDocumentSendHandoffFlow = React.useCallback(
    async (input: {
      sessionId: string;
      assistantId: string;
      intent: {
        customerId: string;
        customerName?: string;
        documentType: AtlasSendableDocumentType;
        documentId: string;
        documentNumber?: string;
      };
    }): Promise<boolean> => {
      const patchAssistant = (content: string, mailHandoff?: MailHandoffPrepareInput) => {
        patchStore((prev) => ({
          ...prev,
          sessions: prev.sessions.map((s) => {
            if (s.id !== input.sessionId) return s;
            return {
              ...s,
              messages: s.messages.map((m) =>
                m.id === input.assistantId ? { ...m, content, mailHandoff } : m,
              ),
              updatedAt: Date.now(),
            };
          }),
        }));
      };

      const draftResRaw = await fetch("/api/ai/documents/mail-draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerId: input.intent.customerId,
          customerName: input.intent.customerName,
          documentType: input.intent.documentType,
          documentId: input.intent.documentId,
        }),
      });
      const draftRes = (await draftResRaw.json()) as GenerateDocumentMailDraftResult;
      if (!draftRes.ok) {
        patchAssistant(resolveDunningError(draftRes.error));
        return true;
      }

      const label = translate("dashboard.aiAssistant.shared.draftCreated");

      patchAssistant(label, {
        kind: "document_send",
        customerId: input.intent.customerId,
        documentType: input.intent.documentType,
        documentId: input.intent.documentId,
        documentNumber: input.intent.documentNumber,
        draftId: draftRes.draftId,
        customerName: input.intent.customerName,
      });
      return true;
    },
    [patchStore, resolveDunningError, translate],
  );

  const dismissMailHandoff = React.useCallback(
    (messageId: string) => {
      if (!activeSession) return;
      patchStore((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== activeSession.id) return s;
          return {
            ...s,
            messages: s.messages.map((m) =>
              m.id === messageId ? { ...m, mailHandoff: undefined } : m,
            ),
            updatedAt: Date.now(),
          };
        }),
      }));
    },
    [activeSession, patchStore],
  );

  const handleTaskConfirm = React.useCallback(async () => {
    const taskId = activeSession?.activeTaskId;
    if (!taskId || busy || !activeSession) return;
    setBusy(true);
    try {
      const result = await postDocumentTaskConfirm({ taskId });
      const assistantId = uid();
      updateActiveSession((session) => ({
        ...session,
        messages: [
          ...session.messages,
          { id: uid(), role: "user", content: "Als Entwurf erstellen" },
          {
            id: assistantId,
            role: "assistant",
            content: result.assistantMessage ?? "Dokument erstellt.",
            taskPayload: result.taskPayload,
          },
        ],
        activeTaskId: null,
        taskPickOptions: undefined,
        taskPreview: undefined,
        taskShowConfirm: false,
        taskContinuation: result.continuation ?? null,
        updatedAt: Date.now(),
      }));
    } catch {
      // ignore
    } finally {
      setBusy(false);
    }
  }, [activeSession, busy, updateActiveSession]);

  const handleTaskCancel = React.useCallback(async () => {
    const taskId = activeSession?.activeTaskId;
    if (!taskId || busy) return;
    setBusy(true);
    try {
      await postDocumentTaskCancel({ taskId });
      updateActiveSession({
        activeTaskId: null,
        taskPickOptions: undefined,
        taskPreview: undefined,
        taskShowConfirm: false,
      });
    } finally {
      setBusy(false);
    }
  }, [activeSession?.activeTaskId, busy, updateActiveSession]);

  const handleTaskContinuation = React.useCallback(
    async (accept: boolean) => {
      const cont = activeSession?.taskContinuation;
      if (!activeSession || !cont || busy) {
        updateActiveSession({ taskContinuation: null });
        return;
      }
      if (!accept) {
        updateActiveSession({ taskContinuation: null });
        return;
      }
      setBusy(true);
      const assistantId = uid();
      updateActiveSession((session) => ({
        ...session,
        taskContinuation: null,
        messages: [
          ...session.messages,
          { id: uid(), role: "user", content: "Ja, weiter" },
          { id: assistantId, role: "assistant", content: "" },
        ],
      }));
      try {
        const result = await postDocumentTaskContinuation({
          chatSessionId: activeSession.id,
          parentTaskId: cont.parentTaskId,
          nextTaskType: cont.nextTaskType as DocumentTaskType,
        });
        applyTaskResponseToSession(
          activeSession.id,
          assistantId,
          result.assistantMessage ?? "",
          result,
        );
      } finally {
        setBusy(false);
      }
    },
    [activeSession, applyTaskResponseToSession, busy, updateActiveSession],
  );

  const clearCurrent = React.useCallback(() => {
    stop();
    patchStore((prev) => {
      if (!prev.activeSessionId) return prev;
      return deleteChatSessionInStore(prev, prev.activeSessionId);
    });
  }, [patchStore, stop]);

  const toggleExpanded = React.useCallback(() => {
    patchStore((prev) => ({ ...prev, expanded: !prev.expanded }));
  }, [patchStore]);

  const selectSession = React.useCallback(
    (sessionId: string) => {
      if (sessionId === store.activeSessionId) return;
      stop();
      patchStore((prev) => ({ ...prev, activeSessionId: sessionId }));
    },
    [patchStore, stop, store.activeSessionId],
  );

  const startNewChat = React.useCallback(() => {
    stop();
    patchStore((prev) => startNewChatInStore(prev));
  }, [patchStore, stop]);

  const setSessionPageContext = React.useCallback(
    (sessionId: string, pageContext: FinanceRowAiContext | undefined) => {
      if (pageContext) {
        sessionPageContextRef.current.set(sessionId, pageContext);
      } else {
        sessionPageContextRef.current.delete(sessionId);
      }
    },
    [],
  );

  const togglePin = React.useCallback(
    (sessionId: string) => {
      patchStore((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId ? { ...s, pinned: !s.pinned, updatedAt: Date.now() } : s,
        ),
      }));
    },
    [patchStore],
  );

  const deleteSession = React.useCallback(
    (sessionId: string) => {
      stop();
      patchStore((prev) => deleteChatSessionInStore(prev, sessionId));
    },
    [patchStore, stop],
  );

  const sendMessage = React.useCallback(
    async (
      text: string,
      pageContext?: FinanceRowAiContext,
      taskType?: DocumentTaskType,
      seedEntities?: import("@/lib/ai/document-task-types").ResolvedEntities,
      shortcutId?: AtlasShortcutId,
    ) => {
      const trimmed = text.trim();
      if (!trimmed || busy || !activeSession) return;

      const sessionId = activeSession.id;
      if (pageContext) {
        setSessionPageContext(sessionId, pageContext);
      }
      const requestPageContext =
        pageContext ?? sessionPageContextRef.current.get(sessionId) ?? undefined;

      const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
      const pendingFollowUp = lastAssistant?.atlasFollowUp ?? null;
      const lastAssistantText = lastAssistant?.content;

      const userMsg: ChatMessage = { id: uid(), role: "user", content: trimmed };
      const assistantId = uid();
      const baseHistory = [...messages, userMsg];

      updateActiveSession((session) => ({
        ...session,
        messages: [...baseHistory, { id: assistantId, role: "assistant", content: "" }],
        title: session.title || deriveSessionTitle(baseHistory) || t.untitled,
        updatedAt: Date.now(),
      }));
      setInput("");
      setBusy(true);
      setLongWait(false);

      const controller = new AbortController();
      abortRef.current = controller;
      const longWaitTimer = window.setTimeout(() => setLongWait(true), 12_000);

      const patchAssistant = (
        content: string,
        extras?: Pick<ChatMessage, "mailHandoff" | "atlasFollowUp" | "atlasActions">,
      ) => {
        patchStore((prev) => ({
          ...prev,
          sessions: prev.sessions.map((s) => {
            if (s.id !== prev.activeSessionId) return s;
            return {
              ...s,
              messages: s.messages.map((m) =>
                m.id === assistantId ? { ...m, content, ...extras } : m,
              ),
              updatedAt: Date.now(),
            };
          }),
        }));
      };

      try {
        let effectiveTaskId = activeSession.activeTaskId;
        const inDocumentTask = Boolean(effectiveTaskId);
        const shouldCallAtlas =
          !requestPageContext &&
          (Boolean(shortcutId) || !inDocumentTask || isLikelyDocumentTaskTopicChange(trimmed));

        if (inDocumentTask && !shortcutId && !isLikelyDocumentTaskTopicChange(trimmed)) {
          const taskHandled = await runTaskChatStream({
            sessionId,
            assistantId,
            trimmed,
            activeTaskId: effectiveTaskId,
            signal: controller.signal,
          });
          if (taskHandled) return;
        }

        let atlasTurn: AtlasTurnResult | null = null;
        if (shouldCallAtlas) {
          const atlasRes = await fetch("/api/ai/atlas-turn", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              message: trimmed,
              pendingFollowUp,
              lastAssistantText,
              activeDocumentTask: inDocumentTask,
              pageContext: {
                pathname,
                ...(extractEntityIdFromPath(pathname) ? { entityId: extractEntityIdFromPath(pathname) } : {}),
              },
              ...(lastEntityLabel ? { lastEntityLabel } : {}),
              ...(shortcutId ? { shortcutId } : {}),
            }),
            signal: controller.signal,
          });
          if (atlasRes.ok) {
            atlasTurn = (await atlasRes.json()) as AtlasTurnResult;
          } else {
            const errBody = (await atlasRes.json().catch(() => null)) as AtlasTurnResult | null;
            atlasTurn = errBody?.ok === false ? errBody : { ok: false, error: "atlas_turn_failed" };
          }
        }

        if (atlasTurn?.ok && atlasTurn.cancelDocumentTask && effectiveTaskId) {
          await postDocumentTaskCancel({ taskId: effectiveTaskId, signal: controller.signal });
          effectiveTaskId = null;
          updateActiveSession({
            activeTaskId: null,
            taskPickOptions: undefined,
            taskPreview: undefined,
            taskShowConfirm: false,
          });
        }

        if (atlasTurn?.ok && atlasTurn.mode === "direct") {
          patchAssistant(atlasTurn.text, {
            atlasFollowUp: atlasTurn.followUp ?? undefined,
            atlasActions: atlasTurn.atlasActions,
          });
          if (atlasTurn.intentKind === "research") {
            if (atlasTurn.notificationSourceId) {
              rememberToastSource(NOTIFICATION_SOURCE.ATLAS_RESEARCH, atlasTurn.notificationSourceId);
            }
            if (!openRef.current) {
              appToast.success(translate("dashboard.notifications.live.atlasResearchDone"), {
                description: translate("dashboard.notifications.live.atlasResearchDoneBody"),
                action: {
                  label: translate("dashboard.notifications.live.open"),
                  onClick: () => setOpen(true),
                },
              });
            }
          }
          return;
        }
        if (atlasTurn && !atlasTurn.ok) {
          patchAssistant(resolveDunningError(atlasTurn.error));
          return;
        }
        if (atlasTurn?.ok && atlasTurn.mode === "dunning") {
          const dunningHandled = await runDunningHandoffFlow({
            sessionId,
            assistantId,
            intent: atlasTurn.intent,
            pageContext: requestPageContext,
          });
          if (dunningHandled) return;
        }
        if (atlasTurn?.ok && atlasTurn.mode === "document_send") {
          const sendHandled = await runDocumentSendHandoffFlow({
            sessionId,
            assistantId,
            intent: atlasTurn.intent,
          });
          if (sendHandled) return;
        }
        if (atlasTurn?.ok && atlasTurn.mode === "document_create") {
          const taskHandled = await runTaskChatStream({
            sessionId,
            assistantId,
            trimmed: atlasTurn.syntheticMessage ?? trimmed,
            activeTaskId: effectiveTaskId,
            signal: controller.signal,
          });
          if (taskHandled) return;
        }

        if (!requestPageContext && !effectiveTaskId) {
          const taskHandled = await runTaskChatStream({
            sessionId,
            assistantId,
            trimmed,
            activeTaskId: null,
            taskType,
            seedEntities,
            signal: controller.signal,
          });
          if (taskHandled) return;
        }

        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            messages: baseHistory.map(({ role, content }) => ({ role, content })),
            ...(requestPageContext ? { pageContext: requestPageContext } : {}),
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          const err = (await res.json().catch(() => null)) as { message?: string } | null;
          patchAssistant(err?.message || t.errorGeneric);
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let acc = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += decoder.decode(value, { stream: true });
          patchAssistant(acc);
        }
        if (!acc.trim()) patchAssistant(t.noAnswer);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          patchAssistant(t.errorGeneric);
        }
      } finally {
        window.clearTimeout(longWaitTimer);
        setLongWait(false);
        setBusy(false);
        abortRef.current = null;
      }
    },
    [
      activeSession,
      busy,
      lastEntityLabel,
      messages,
      patchStore,
      pathname,
      runDunningHandoffFlow,
      runDocumentSendHandoffFlow,
      runTaskChatStream,
      resolveDunningError,
      setOpen,
      setSessionPageContext,
      t,
      translate,
      updateActiveSession,
    ],
  );

  const executeAtlasFollowUp = React.useCallback(
    async (followUp: AtlasFollowUpContext) => {
      if (busy || !activeSession) return;
      setLastEntityLabel((current) => nextLastEntityLabel(followUp, current));
      if (followUp.kind === "document_create") {
        const synthetic = followUpToSyntheticMessage(followUp);
        if (synthetic) await sendMessage(synthetic);
        return;
      }
      const dispatch = resolveFollowUpDispatch(followUp);
      if (!dispatch) return;

      if (dispatch.type === "open_dialog") {
        atlasDialog?.openAtlasDialog(
          dispatch.dialogId,
          mergeAtlasDialogPrefill(dispatch.dialogId, dispatch.prefill, lastEntityLabel),
        );
        return;
      }
      if (dispatch.type === "navigate") {
        router.push(dispatch.path);
        return;
      }

      const sessionId = activeSession.id;
      const userMsg: ChatMessage = { id: uid(), role: "user", content: dispatch.syntheticMessage };
      const assistantId = uid();
      const baseHistory = [...messages, userMsg];

      updateActiveSession((session) => ({
        ...session,
        messages: [...baseHistory, { id: assistantId, role: "assistant", content: "" }],
        updatedAt: Date.now(),
      }));
      setBusy(true);
      try {
        switch (dispatch.type) {
          case "dunning":
            await runDunningHandoffFlow({ sessionId, assistantId, intent: dispatch.intent });
            break;
          case "document_send":
            await runDocumentSendHandoffFlow({ sessionId, assistantId, intent: dispatch.intent });
            break;
          default:
            assertNever(dispatch);
        }
      } finally {
        setBusy(false);
      }
    },
    [
      activeSession,
      atlasDialog,
      busy,
      lastEntityLabel,
      messages,
      router,
      runDunningHandoffFlow,
      runDocumentSendHandoffFlow,
      sendMessage,
      updateActiveSession,
    ],
  );

  const handleTaskPick = React.useCallback(
    (option: PickOption) => {
      void sendMessage(option.id);
    },
    [sendMessage],
  );

  const startDocumentTask = React.useCallback(
    async (
      taskType: DocumentTaskType,
      seedMessage?: string,
      seedEntities?: import("@/lib/ai/document-task-types").ResolvedEntities,
    ) => {
      const label = DOCUMENT_TASK_TYPE_LABELS[taskType];
      const text = seedMessage?.trim() || `Erstelle ein ${label}`;
      setOpen(true);
      await sendMessage(text, undefined, taskType, seedEntities);
    },
    [sendMessage, setOpen],
  );

  const send = React.useCallback(async () => {
    await sendMessage(input);
  }, [input, sendMessage]);

  const sendShortcut = React.useCallback(
    (id: AtlasShortcutId) => {
      const shortcut = getAtlasShortcut(id);
      if (!shortcut || busy) return;
      if (shortcut.clientDialog) {
        atlasDialog?.openAtlasDialog(shortcut.clientDialog, {});
        return;
      }
      const text = translate(shortcut.userMessageKey);
      void sendMessage(text, undefined, undefined, undefined, id);
    },
    [atlasDialog, busy, sendMessage, translate],
  );

  const explainFinanceRow = React.useCallback(
    (ctx: FinanceRowAiContext, userPrompt?: string) => {
      const prompt =
        userPrompt?.trim() ||
        translate("dashboard.aiAssistant.chat.explainFinanceRowPrompt", { rowLabel: ctx.rowLabel });
      stop();

      const sessionId = uid();
      const userMsg: ChatMessage = { id: uid(), role: "user", content: prompt };
      const assistantId = uid();
      const baseHistory = [userMsg];
      sessionPageContextRef.current.set(sessionId, ctx);

      patchStore((prev) => ({
        ...prev,
        activeSessionId: sessionId,
        sessions: [
          {
            id: sessionId,
            title: deriveSessionTitle(baseHistory) || t.untitled,
            messages: [...baseHistory, { id: assistantId, role: "assistant", content: "" }],
            pinned: false,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
          ...prev.sessions,
        ],
      }));
      setInput("");
      setOpen(true);

      void (async () => {
        setBusy(true);
        setLongWait(false);
        const controller = new AbortController();
        abortRef.current = controller;
        const longWaitTimer = window.setTimeout(() => setLongWait(true), 12_000);

        const patchAssistant = (content: string) => {
          patchStore((prev) => ({
            ...prev,
            sessions: prev.sessions.map((s) => {
              if (s.id !== sessionId) return s;
              return {
                ...s,
                messages: s.messages.map((m) => (m.id === assistantId ? { ...m, content } : m)),
                updatedAt: Date.now(),
              };
            }),
          }));
        };

        try {
          const res = await fetch("/api/ai/chat", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              messages: baseHistory.map(({ role, content }) => ({ role, content })),
              pageContext: ctx,
            }),
            signal: controller.signal,
          });

          if (!res.ok || !res.body) {
            const err = (await res.json().catch(() => null)) as { message?: string } | null;
            patchAssistant(err?.message || t.errorGeneric);
            return;
          }

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let acc = "";
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            acc += decoder.decode(value, { stream: true });
            patchAssistant(acc);
          }
          if (!acc.trim()) patchAssistant(t.noAnswer);
        } catch (err) {
          if (!(err instanceof DOMException && err.name === "AbortError")) {
            patchAssistant(t.errorGeneric);
          }
        } finally {
          window.clearTimeout(longWaitTimer);
          setLongWait(false);
          setBusy(false);
          abortRef.current = null;
        }
      })();
    },
    [patchStore, stop, setOpen, t, translate],
  );

  React.useEffect(() => {
    if (!aiChatBridge) return;
    aiChatBridge.register({
      sendMessage,
      startNewChat,
      explainFinanceRow,
      startDocumentTask,
    });
    return () => aiChatBridge.register(null);
  }, [aiChatBridge, explainFinanceRow, sendMessage, startDocumentTask, startNewChat]);

  const saveCompactPosition = React.useCallback(
    (position: { x: number; y: number }) => {
      setSavedCompactPos(position);
      saveChatUiState(userId, { compactX: position.x, compactY: position.y });
    },
    [userId],
  );

  const saveCompactSize = React.useCallback(
    (size: AiChatPanelSize) => {
      setSavedCompactSize(size);
      saveChatUiState(userId, { compactW: size.width, compactH: size.height });
    },
    [userId],
  );

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  const chatPanel =
    open && mounted ? (
      <AiChatWidgetPanel
      t={t}
      speechLang={speechLang}
      userId={userId}
      userAvatarUrl={userAvatarUrl}
      expanded={expanded}
      store={store}
      activeSession={activeSession}
      messages={messages}
      busy={busy}
      longWait={longWait}
      input={input}
      savedCompactPos={savedCompactPos}
      savedCompactSize={savedCompactSize}
      onSaveCompactPosition={saveCompactPosition}
      onSaveCompactSize={saveCompactSize}
      onClose={() => {
        patchStore(discardEmptyChatSessions);
        setOpen(false);
      }}
      onInputChange={setInput}
      onKeyDown={onKeyDown}
      onSend={() => void send()}
      onShortcut={sendShortcut}
      onStop={stop}
      inputRef={inputRef}
      onClear={clearCurrent}
      onToggleExpand={toggleExpanded}
      onTogglePin={() => activeSession && togglePin(activeSession.id)}
      onNewChat={startNewChat}
      onSelectSession={selectSession}
      onDeleteSession={deleteSession}
      onTogglePinSession={togglePin}
      onTaskConfirm={() => void handleTaskConfirm()}
      onTaskCancel={() => void handleTaskCancel()}
      onTaskPick={handleTaskPick}
      onTaskContinuation={(accept) => void handleTaskContinuation(accept)}
      onDismissMailHandoff={dismissMailHandoff}
      onAtlasFollowUp={(followUp) => void executeAtlasFollowUp(followUp)}
    />
  ) : null;

  if (isHost) {
    return chatPanel;
  }

  if (!open) {
    if (!mounted || !storeLoaded) return null;

    return (
      <Button
        type="button"
        variant="outline"
        size="icon-lg"
        aria-label={t.openAria}
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-50 size-14 shadow-lg transition-transform hover:scale-[1.02]"
      >
        <Stars03 className="size-6 shrink-0" aria-hidden="true" />
      </Button>
    );
  }

  return chatPanel;
}

type AiChatWidgetPanelProps = {
  t: AiChatCopy;
  speechLang: string;
  userId: string;
  userAvatarUrl?: string | null;
  expanded: boolean;
  store: ChatStore;
  activeSession: ChatSession | null;
  messages: ChatMessage[];
  busy: boolean;
  longWait: boolean;
  input: string;
  savedCompactPos: { x: number; y: number } | null;
  savedCompactSize: AiChatPanelSize | null;
  onSaveCompactPosition: (position: { x: number; y: number }) => void;
  onSaveCompactSize: (size: AiChatPanelSize) => void;
  onClose: () => void;
  onInputChange: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onSend: () => void;
  onShortcut: (id: AtlasShortcutId) => void;
  onStop: () => void;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onClear: () => void;
  onToggleExpand: () => void;
  onTogglePin: () => void;
  onNewChat: () => void;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onTogglePinSession: (id: string) => void;
  onTaskConfirm: () => void;
  onTaskCancel: () => void;
  onTaskPick: (option: PickOption) => void;
  onTaskContinuation: (accept: boolean) => void;
  onDismissMailHandoff: (messageId: string) => void;
  onAtlasFollowUp: (followUp: AtlasFollowUpContext) => void;
};

function AiChatWidgetPanel({
  t,
  speechLang,
  userId,
  userAvatarUrl,
  expanded,
  store,
  activeSession,
  messages,
  busy,
  longWait,
  input,
  savedCompactPos,
  savedCompactSize,
  onSaveCompactPosition,
  onSaveCompactSize,
  onClose,
  onInputChange,
  onKeyDown,
  onSend,
  onShortcut,
  onStop,
  inputRef,
  onClear,
  onToggleExpand,
  onTogglePin,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  onTogglePinSession,
  onTaskConfirm,
  onTaskCancel,
  onTaskPick,
  onTaskContinuation,
  onDismissMailHandoff,
  onAtlasFollowUp,
}: AiChatWidgetPanelProps) {
  const shellBounds = useAiChatShellBounds(true);
  const isMobile = shouldFillChatStage(useSimplaveLayout());
  const shellMargin = isMobile ? AI_CHAT_MOBILE_MARGIN_PX : 16;

  const baseCompactSize = React.useMemo(() => {
    const defaults = defaultCompactSize(shellBounds, isMobile);
    if (!savedCompactSize) return defaults;
    return clampPanelSize(
      savedCompactSize.width,
      savedCompactSize.height,
      shellBounds,
      shellMargin,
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
    enabled: !expanded && !isMobile,
    bounds: shellBounds,
    panelWidth: compactPanelSize.width,
    panelHeight: compactPanelSize.height,
    savedPosition: savedCompactPos,
    onPositionChange: onSaveCompactPosition,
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

  const handleSizeChange = React.useCallback(
    (size: AiChatPanelSize) => {
      setLiveSize(size);
    },
    [],
  );

  const resize = useResizablePanel({
    enabled: !expanded && !isMobile,
    bounds: shellBounds,
    size: compactPanelSize,
    position: compactPosition,
    onSizeChange: handleSizeChange,
    margin: shellMargin,
  });

  const finishResize = React.useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      resize.onResizePointerUp(event);
      const next = liveSize ?? baseCompactSize;
      onSaveCompactSize(next);
    },
    [baseCompactSize, liveSize, onSaveCompactSize, resize],
  );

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
        minWidth: AI_CHAT_PANEL_MIN_WIDTH_PX,
        minHeight: AI_CHAT_PANEL_MIN_HEIGHT_PX,
        maxWidth: `calc(100vw - ${shellMargin * 2}px)`,
        maxHeight: `calc(100dvh - ${shellBounds.top + shellMargin}px)`,
      };

  const panelClass = isMobile
    ? "flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--shell-main-bg)]"
    : expanded
      ? "flex min-h-0 flex-1 overflow-hidden rounded-3xl border border-border/80 bg-background text-foreground shadow-2xl"
      : "flex min-h-0 flex-1 flex-col overflow-hidden";

  const sortedSessions = sortSessionsForDisplay(visibleChatSessions(store.sessions));
  const pinnedSessions = sortedSessions.filter((s) => s.pinned);
  const recentSessions = sortedSessions.filter((s) => !s.pinned);

  const panel = (
    <div className={shellClass} style={shellStyle} role="dialog" aria-label={t.title}>
      {!expanded && !isMobile ? (
        <PanelResizeHandles
          t={t}
          isMobile={isMobile}
          isResizing={resize.isResizing}
          onEastPointerDown={resize.onEastPointerDown}
          onSouthPointerDown={resize.onSouthPointerDown}
          onSouthEastPointerDown={resize.onSouthEastPointerDown}
          onResizePointerMove={resize.onResizePointerMove}
          onResizePointerUp={finishResize}
          onResizePointerCancel={finishResize}
        />
      ) : null}
      <div className={panelClass}>
        <div className="flex min-h-0 flex-1">
          {expanded && !isMobile ? (
            <SessionSidebar
              t={t}
              pinnedSessions={pinnedSessions}
              recentSessions={recentSessions}
              activeSessionId={store.activeSessionId}
              onSelect={onSelectSession}
              onNewChat={onNewChat}
              onTogglePin={onTogglePinSession}
              onDelete={onDeleteSession}
            />
          ) : null}

          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <ChatSurface>
            <ChatHeader
              t={t}
              expanded={expanded && !isMobile}
              showExpand={!isMobile}
              draggable={!expanded}
              isDragging={drag.isDragging}
              dragHint={t.dragHint}
              onDragPointerDown={drag.onDragHandlePointerDown}
              onDragPointerMove={drag.onDragHandlePointerMove}
              onDragPointerUp={drag.onDragHandlePointerUp}
              onDragPointerCancel={drag.onDragHandlePointerCancel}
              sessionTitle={activeSession?.title || t.untitled}
              isPinned={Boolean(activeSession?.pinned)}
              onClear={onClear}
              onClose={onClose}
              onToggleExpand={onToggleExpand}
              onTogglePin={onTogglePin}
              onNewChat={onNewChat}
              compactSessions={expanded && !isMobile ? [] : sortedSessions.slice(0, 8)}
              activeSessionId={store.activeSessionId}
              onSelectSession={onSelectSession}
            />

            <AiTaskBadge
              taskType={activeSession?.taskMeta?.taskType}
              progressLabel={activeSession?.taskMeta?.progressLabel}
              status={activeSession?.taskMeta?.status}
            />

            <ChatSurfaceBody>
            {messages.length === 0 &&
            !activeSession?.taskPickOptions?.length &&
            !activeSession?.taskShowConfirm &&
            !activeSession?.taskContinuation ? (
              <ChatSurfaceEmpty
                title={t.emptyGreeting}
                description={t.emptyHint}
              />
            ) : (
            <MessageScrollerProvider
              autoScroll
              defaultScrollPosition="last-anchor"
              scrollPreviousItemPeek={64}
            >
              <MessageScrollerRoot className="min-h-0 flex-1">
                <MessageScrollerViewport>
                  <MessageScrollerContent
                    aria-busy={busy}
                    className={cn(
                      "mx-auto w-full gap-6 px-4 py-4",
                      expanded && "max-w-3xl px-6 sm:px-8",
                    )}
                  >
                    {messages.map((m) => (
                      <MessageScrollerItem
                        key={m.id}
                        messageId={m.id}
                        scrollAnchor={m.role === "user"}
                      >
                        <AtlasMessage
                          messageId={m.id}
                          role={m.role}
                          content={m.content}
                          mailHandoff={m.mailHandoff}
                          atlasActions={m.atlasActions}
                          userId={userId}
                          userAvatarUrl={userAvatarUrl}
                          busy={busy}
                          thinkingLabel={longWait ? t.thinkingLong : t.thinking}
                          thinkingAria={t.thinkingAria}
                          onDismissMailHandoff={onDismissMailHandoff}
                          onAtlasFollowUp={onAtlasFollowUp}
                        />
                      </MessageScrollerItem>
                    ))}
                    {activeSession?.taskPickOptions?.length ? (
                      <MessageScrollerItem messageId="atlas-task-pick">
                        <AiTaskPickChips
                          options={activeSession.taskPickOptions}
                          disabled={busy}
                          onPick={onTaskPick}
                        />
                      </MessageScrollerItem>
                    ) : null}
                    {activeSession?.taskShowConfirm && activeSession.taskPreview ? (
                      <MessageScrollerItem messageId="atlas-task-preview">
                        <AiTaskPreviewCard
                          preview={activeSession.taskPreview}
                          disabled={busy}
                          onConfirm={onTaskConfirm}
                          onCancel={onTaskCancel}
                        />
                      </MessageScrollerItem>
                    ) : null}
                    {activeSession?.taskContinuation ? (
                      <MessageScrollerItem messageId="atlas-task-continuation">
                        <AiTaskContinuationPrompt
                          nextTaskType={activeSession.taskContinuation.nextTaskType as DocumentTaskType}
                          parentTaskId={activeSession.taskContinuation.parentTaskId}
                          label={activeSession.taskContinuation.label}
                          disabled={busy}
                          onAccept={() => onTaskContinuation(true)}
                          onDecline={() => onTaskContinuation(false)}
                        />
                      </MessageScrollerItem>
                    ) : null}
                  </MessageScrollerContent>
                </MessageScrollerViewport>
                <MessageScrollerButton />
              </MessageScrollerRoot>
            </MessageScrollerProvider>
            )}
            </ChatSurfaceBody>

            <ChatInput
              t={t}
              speechLang={speechLang}
              input={input}
              busy={busy}
              expanded={expanded}
              inputRef={inputRef}
              onInputChange={onInputChange}
              onKeyDown={onKeyDown}
              onSend={onSend}
              onShortcut={onShortcut}
              onStop={onStop}
            />
            </ChatSurface>
          </div>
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
    </>,
    document.body,
  );
}

function PanelResizeHandles({
  t,
  isMobile,
  isResizing,
  onEastPointerDown,
  onSouthPointerDown,
  onSouthEastPointerDown,
  onResizePointerMove,
  onResizePointerUp,
  onResizePointerCancel,
}: {
  t: AiChatCopy;
  isMobile: boolean;
  isResizing: boolean;
  onEastPointerDown: (event: React.PointerEvent<HTMLElement>) => void;
  onSouthPointerDown: (event: React.PointerEvent<HTMLElement>) => void;
  onSouthEastPointerDown: (event: React.PointerEvent<HTMLElement>) => void;
  onResizePointerMove: (event: React.PointerEvent<HTMLElement>) => void;
  onResizePointerUp: (event: React.PointerEvent<HTMLElement>) => void;
  onResizePointerCancel: (event: React.PointerEvent<HTMLElement>) => void;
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
        aria-label={t.resizeWidth}
        title={t.resizeWidth}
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
        aria-label={t.resizeHeight}
        title={t.resizeHeight}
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
        aria-label={t.resizeCorner}
        title={t.resizeCorner}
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

function emptyStoreFallback(): ChatStore {
  const session: ChatSession = {
    id: "pending",
    title: "",
    messages: [],
    pinned: false,
    createdAt: 0,
    updatedAt: 0,
  };
  return { activeSessionId: session.id, sessions: [session], expanded: false };
}

function compactSessionLabel(session: ChatSession, t: AiChatCopy, maxLen = 48): string {
  const title = session.title || t.untitled;
  const prefix = session.pinned ? `${t.pinnedSection}: ` : "";
  const full = `${prefix}${title}`;
  return full.length > maxLen ? `${full.slice(0, maxLen - 1)}…` : full;
}

function ChatHeader({
  t,
  expanded,
  showExpand = true,
  draggable,
  isDragging,
  dragHint,
  onDragPointerDown,
  onDragPointerMove,
  onDragPointerUp,
  onDragPointerCancel,
  sessionTitle,
  isPinned,
  onClear,
  onClose,
  onToggleExpand,
  onTogglePin,
  onNewChat,
  compactSessions,
  activeSessionId,
  onSelectSession,
}: {
  t: AiChatCopy;
  expanded: boolean;
  showExpand?: boolean;
  draggable?: boolean;
  isDragging?: boolean;
  dragHint?: string;
  onDragPointerDown?: (event: React.PointerEvent<HTMLElement>) => void;
  onDragPointerMove?: (event: React.PointerEvent<HTMLElement>) => void;
  onDragPointerUp?: (event: React.PointerEvent<HTMLElement>) => void;
  onDragPointerCancel?: (event: React.PointerEvent<HTMLElement>) => void;
  sessionTitle: string;
  isPinned: boolean;
  onClear: () => void;
  onClose: () => void;
  onToggleExpand: () => void;
  onTogglePin: () => void;
  onNewChat: () => void;
  compactSessions: ChatSession[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
}) {
  const activeCompactSession = compactSessions.find((s) => s.id === activeSessionId);
  const title = activeCompactSession?.title || sessionTitle || t.untitled;

  return (
    <>
      <ChatSurfaceHeader
        title={title}
        subtitle={t.headerSubtitle}
        dragProps={{
          enabled: draggable,
          isDragging,
          hint: dragHint,
          onPointerDown: onDragPointerDown,
          onPointerMove: onDragPointerMove,
          onPointerUp: onDragPointerUp,
          onPointerCancel: onDragPointerCancel,
        }}
        actions={
          <>
            <ChatSurfaceIconButton
              data-no-drag
              aria-label={t.newChat}
              title={t.newChat}
              onClick={onNewChat}
            >
              <RefreshCw aria-hidden="true" />
            </ChatSurfaceIconButton>
            <ChatSurfaceIconButton
              data-no-drag
              aria-label={isPinned ? t.unpin : t.pin}
              title={isPinned ? t.unpin : t.pin}
              onClick={onTogglePin}
            >
              {isPinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
            </ChatSurfaceIconButton>
            <ChatSurfaceIconButton
              data-no-drag
              aria-label={t.clear}
              title={t.clear}
              onClick={onClear}
            >
              <Trash2 aria-hidden="true" />
            </ChatSurfaceIconButton>
            {showExpand ? (
              <ChatSurfaceIconButton
                data-no-drag
                aria-label={expanded ? t.shrink : t.expand}
                title={expanded ? t.shrink : t.expand}
                onClick={onToggleExpand}
              >
                {expanded ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
              </ChatSurfaceIconButton>
            ) : null}
            <CloseButton
              data-no-drag
              aria-label={t.close}
              title={t.close}
              onClick={onClose}
              className="size-8"
            />
          </>
        }
      />
      {!expanded && compactSessions.length > 1 ? (
        <div className="flex items-center gap-2 border-b border-border/60 px-4 py-2" data-no-drag>
          <NativeSelect
            aria-label={t.history}
            size="sm"
            className="min-w-0 flex-1"
            value={
              compactSessions.some((s) => s.id === activeSessionId) ? (activeSessionId ?? "") : ""
            }
            onChange={(e) => onSelectSession(e.target.value)}
          >
            <option value="" disabled hidden />
            {compactSessions.map((s) => (
              <option key={s.id} value={s.id}>
                {compactSessionLabel(s, t)}
              </option>
            ))}
          </NativeSelect>
        </div>
      ) : null}
    </>
  );
}

function SessionSidebar({
  t,
  pinnedSessions,
  recentSessions,
  activeSessionId,
  onSelect,
  onNewChat,
  onTogglePin,
  onDelete,
}: {
  t: AiChatCopy;
  pinnedSessions: ChatSession[];
  recentSessions: ChatSession[];
  activeSessionId: string | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onTogglePin: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)]">
      <div className="border-b border-[var(--shell-border-subtle)] p-3">
        <Button type="button" variant="outline" className="w-full justify-start gap-2" onClick={onNewChat}>
          <MessageSquarePlus className="size-4" aria-hidden="true" />
          {t.newChat}
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {pinnedSessions.length > 0 ? (
          <SessionGroup
            label={t.pinnedSection}
            sessions={pinnedSessions}
            activeSessionId={activeSessionId}
            untitled={t.untitled}
            pinLabel={t.unpin}
            deleteLabel={t.deleteChat}
            onSelect={onSelect}
            onTogglePin={onTogglePin}
            onDelete={onDelete}
          />
        ) : null}
        <SessionGroup
          label={t.recentSection}
          sessions={recentSessions}
          activeSessionId={activeSessionId}
          untitled={t.untitled}
          pinLabel={t.pin}
          deleteLabel={t.deleteChat}
          onSelect={onSelect}
          onTogglePin={onTogglePin}
          onDelete={onDelete}
        />
      </div>
    </aside>
  );
}

function SessionGroup({
  label,
  sessions,
  activeSessionId,
  untitled,
  pinLabel,
  deleteLabel,
  onSelect,
  onTogglePin,
  onDelete,
}: {
  label: string;
  sessions: ChatSession[];
  activeSessionId: string | null;
  untitled: string;
  pinLabel: string;
  deleteLabel: string;
  onSelect: (id: string) => void;
  onTogglePin: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  if (sessions.length === 0) return null;

  return (
    <SidebarGroup className="py-0">
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {sessions.map((session) => {
            const active = session.id === activeSessionId;
            const title = session.title || untitled;
            return (
              <SidebarMenuItem key={session.id}>
                <SidebarMenuButton
                  isActive={active}
                  tooltip={title}
                  className="pr-14"
                  onClick={() => onSelect(session.id)}
                >
                  <span>{title}</span>
                </SidebarMenuButton>
                <SidebarMenuAction
                  showOnHover
                  className="right-7"
                  aria-label={pinLabel}
                  title={pinLabel}
                  onClick={(event) => {
                    event.stopPropagation();
                    onTogglePin(session.id);
                  }}
                >
                  {session.pinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
                </SidebarMenuAction>
                <SidebarMenuAction
                  showOnHover
                  aria-label={deleteLabel}
                  title={deleteLabel}
                  onClick={(event) => {
                    event.stopPropagation();
                    onDelete(session.id);
                  }}
                >
                  <Trash2 aria-hidden="true" />
                </SidebarMenuAction>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

function dictationErrorMessage(t: AiChatCopy, code: SpeechDictationErrorCode): string {
  switch (code) {
    case "permission-denied":
      return t.dictationErrorPermission;
    case "network":
      return t.dictationErrorNetwork;
    case "no-microphone":
      return t.dictationErrorMicrophone;
    case "start-failed":
      return t.dictationErrorStart;
    case "not-supported":
      return t.dictationErrorUnsupported;
    default:
      return t.dictationErrorGeneric;
  }
}

function ChatInput({
  t,
  speechLang,
  input,
  busy,
  expanded,
  inputRef,
  onInputChange,
  onKeyDown,
  onSend,
  onShortcut,
  onStop,
}: {
  t: AiChatCopy;
  speechLang: string;
  input: string;
  busy: boolean;
  expanded: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onInputChange: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onSend: () => void;
  onShortcut: (id: AtlasShortcutId) => void;
  onStop: () => void;
}) {
  const handleDictationError = React.useCallback(
    (code: SpeechDictationErrorCode) => {
      appToast.error(dictationErrorMessage(t, code));
    },
    [t],
  );

  const { supported: dictationSupported, listening, toggle: toggleDictation, stop: stopDictation } =
    useSpeechDictation({
      lang: speechLang,
      onTranscriptChange: onInputChange,
      onError: handleDictationError,
    });

  React.useEffect(() => {
    if (busy) stopDictation();
  }, [busy, stopDictation]);

  return (
    <div className={cn(expanded && "mx-auto w-full max-w-3xl")}>
      <ChatSurfaceComposer
        value={input}
        onValueChange={onInputChange}
        onSubmit={onSend}
        onKeyDown={onKeyDown}
        placeholder={t.placeholder}
        disabled={busy}
        sendLabel={t.send}
        inputRef={inputRef}
        leading={
          <div className="shrink-0">
            <AtlasShortcutMenu disabled={busy} onSelect={onShortcut} />
          </div>
        }
        trailing={
          <>
            {dictationSupported ? (
              <ChatSurfaceIconButton
                type="button"
                variant={listening ? "destructive" : "outline"}
                onClick={() => toggleDictation(input)}
                disabled={busy}
                aria-label={listening ? t.dictationStop : t.dictationStart}
                title={listening ? t.dictationStop : t.dictationStart}
                aria-pressed={listening}
                className={cn(listening && "motion-safe:animate-pulse")}
              >
                <Mic aria-hidden="true" />
              </ChatSurfaceIconButton>
            ) : null}
            {busy ? (
              <ChatSurfaceIconButton
                type="button"
                variant="destructive"
                onClick={onStop}
                aria-label={t.stop}
                title={t.stop}
              >
                <Square aria-hidden="true" />
              </ChatSurfaceIconButton>
            ) : null}
          </>
        }
      />
      <p className="px-4 pb-2 text-center text-[10px] text-muted-foreground">{t.enterHint}</p>
    </div>
  );
}

function ThinkingIndicator({ label, ariaLabel }: { label: string; ariaLabel: string }) {
  return (
    <div
      className="flex items-center gap-2.5 py-0.5"
      role="status"
      aria-live="polite"
      aria-label={ariaLabel}
    >
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="flex items-center gap-1" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="size-1.5 rounded-full bg-muted-foreground opacity-70 motion-safe:animate-bounce"
            style={{ animationDelay: `${i * 160}ms`, animationDuration: "0.9s" }}
          />
        ))}
      </span>
    </div>
  );
}

function AtlasMessage({
  messageId,
  role,
  content,
  mailHandoff,
  atlasActions,
  userId,
  userAvatarUrl,
  busy,
  thinkingLabel,
  thinkingAria,
  onDismissMailHandoff,
  onAtlasFollowUp,
}: {
  messageId: string;
  role: Role;
  content: string;
  mailHandoff?: MailHandoffPrepareInput;
  atlasActions?: import("@/lib/ai/atlas-follow-up").AtlasBriefingAction[];
  userId: string;
  userAvatarUrl?: string | null;
  busy: boolean;
  thinkingLabel: string;
  thinkingAria: string;
  onDismissMailHandoff: (messageId: string) => void;
  onAtlasFollowUp: (followUp: AtlasFollowUpContext) => void;
}) {
  const isUser = role === "user";
  const align = isUser ? "end" : "start";
  const showThinking = !isUser && busy && content.length === 0;
  const showStreamCursor = !isUser && busy && content.length > 0;

  return (
    <Message align={align}>
      <MessageAvatar>
        {isUser ? (
          <ChatUserMessageAvatar userId={userId} name="Du" avatarUrl={userAvatarUrl} />
        ) : (
          <AtlasMessageAvatar />
        )}
      </MessageAvatar>
      <MessageContent>
        {!isUser ? <MessageHeader>Atlas</MessageHeader> : null}
        <Bubble
          variant={isUser ? "default" : "secondary"}
          align={align}
          className={cn(showThinking && "min-w-[9.5rem]")}
        >
          <BubbleContent className="whitespace-pre-wrap wrap-break-word">
            {showThinking ? (
              <ThinkingIndicator label={thinkingLabel} ariaLabel={thinkingAria} />
            ) : (
              <>
                {content}
                {showStreamCursor ? (
                  <span
                    className="ml-0.5 inline-block h-[1em] w-0.5 translate-y-px animate-pulse rounded-sm bg-primary align-middle"
                    aria-hidden="true"
                  />
                ) : null}
                {mailHandoff ? (
                  <MailHandoffCard
                    prepareInput={mailHandoff}
                    onDecline={() => onDismissMailHandoff(messageId)}
                    onOpened={() => onDismissMailHandoff(messageId)}
                  />
                ) : null}
                {atlasActions && atlasActions.length > 0 ? (
                  <div className="mt-3 flex flex-col gap-2 border-t border-border/60 pt-2">
                    {atlasActions.map((action) => (
                      <Button
                        key={action.id}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-auto min-h-8 justify-start whitespace-normal px-2.5 py-1.5 text-left text-xs"
                        disabled={busy}
                        data-no-drag
                        onClick={() => onAtlasFollowUp(action.followUp)}
                      >
                        {action.label}
                      </Button>
                    ))}
                  </div>
                ) : null}
              </>
            )}
          </BubbleContent>
        </Bubble>
      </MessageContent>
    </Message>
  );
}
