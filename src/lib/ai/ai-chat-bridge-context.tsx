"use client";

import React from "react";
import type { FinanceRowAiContext } from "@/lib/finance/finance-row-ai-context";
import type { DocumentTaskType, ResolvedEntities } from "@/lib/ai/document-task-types";

export type AiChatBridgeRegistration = {
  sendMessage: (text: string, pageContext?: FinanceRowAiContext) => Promise<void>;
  startNewChat: () => void;
  explainFinanceRow: (ctx: FinanceRowAiContext, userPrompt?: string) => void;
  startDocumentTask: (
    taskType: DocumentTaskType,
    seedMessage?: string,
    seedEntities?: ResolvedEntities,
  ) => void;
};

type AiChatBridgeContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  register: (registration: AiChatBridgeRegistration | null) => void;
  explainFinanceRow: (ctx: FinanceRowAiContext, userPrompt?: string) => void;
  startDocumentTask: (
    taskType: DocumentTaskType,
    seedMessage?: string,
    seedEntities?: ResolvedEntities,
  ) => void;
};

const AiChatBridgeContext = React.createContext<AiChatBridgeContextValue | null>(null);

export function AiChatBridgeProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const registrationRef = React.useRef<AiChatBridgeRegistration | null>(null);

  const register = React.useCallback((registration: AiChatBridgeRegistration | null) => {
    registrationRef.current = registration;
  }, []);

  const explainFinanceRow = React.useCallback((ctx: FinanceRowAiContext, userPrompt?: string) => {
    const reg = registrationRef.current;
    if (!reg) return;
    setOpen(true);
    reg.explainFinanceRow(ctx, userPrompt);
  }, []);

  const startDocumentTask = React.useCallback(
    (taskType: DocumentTaskType, seedMessage?: string, seedEntities?: ResolvedEntities) => {
      const reg = registrationRef.current;
      if (!reg) return;
      setOpen(true);
      reg.startDocumentTask(taskType, seedMessage, seedEntities);
    },
    [],
  );

  const value = React.useMemo(
    () => ({ open, setOpen, register, explainFinanceRow, startDocumentTask }),
    [open, register, explainFinanceRow, startDocumentTask],
  );

  return <AiChatBridgeContext.Provider value={value}>{children}</AiChatBridgeContext.Provider>;
}

export function useAiChatBridge(): AiChatBridgeContextValue {
  const ctx = React.useContext(AiChatBridgeContext);
  if (!ctx) {
    throw new Error("useAiChatBridge must be used within AiChatBridgeProvider");
  }
  return ctx;
}

/** Optional hook — gibt null zurück wenn Provider fehlt (z. B. in Tests). */
export function useAiChatBridgeOptional(): AiChatBridgeContextValue | null {
  return React.useContext(AiChatBridgeContext);
}
