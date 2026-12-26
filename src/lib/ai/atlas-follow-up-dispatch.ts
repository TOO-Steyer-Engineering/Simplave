/**
 * Pure Client-Dispatch-Entscheidung für Atlas-Follow-up-Buttons.
 * Repliziert exakt die Guards des bisherigen executeAtlasFollowUp (AiChatWidget).
 * AS1.3 erweitert documentType um "order", AS1.5 ergänzt den Zweig "open_dialog".
 */

import type { AtlasDialogId, AtlasFollowUpContext } from "@/lib/ai/atlas-follow-up";
import { followUpToSyntheticMessage } from "@/lib/ai/atlas-follow-up";

export type AtlasSendableDocumentType = "invoice" | "offer" | "order";

export type AtlasFollowUpDispatch =
  | {
      type: "dunning";
      syntheticMessage: string;
      intent: { kind: "create"; customerName: string; customerId?: string; level?: number };
    }
  | {
      type: "document_send";
      syntheticMessage: string;
      intent: {
        customerId: string;
        customerName?: string;
        documentType: AtlasSendableDocumentType;
        documentId: string;
        documentNumber?: string;
      };
    }
  | { type: "open_dialog"; dialogId: AtlasDialogId; prefill: Record<string, string> }
  | { type: "navigate"; path: string };

const SENDABLE_DOCUMENT_TYPES: readonly string[] = ["invoice", "offer", "order"];

export function mergeAtlasDialogPrefill(
  dialogId: AtlasDialogId,
  prefill: Record<string, string>,
  lastEntityLabel?: string | null,
): Record<string, string> {
  const entity = lastEntityLabel?.trim();
  if (dialogId === "crm_lead_create" && entity && !prefill.company?.trim()) {
    return { ...prefill, company: entity };
  }
  return prefill;
}

export function nextLastEntityLabel(
  followUp: Pick<AtlasFollowUpContext, "kind" | "label" | "customerName">,
  current: string | null,
): string | null {
  const customer = followUp.customerName?.trim();
  if (customer) return customer;
  if (followUp.kind === "navigate") {
    const label = followUp.label?.trim();
    if (label) return label;
  }
  return current;
}

export function resolveFollowUpDispatch(
  followUp: AtlasFollowUpContext,
): AtlasFollowUpDispatch | null {
  if (followUp.kind === "open_dialog") {
    if (!followUp.dialogId) return null;
    return { type: "open_dialog", dialogId: followUp.dialogId, prefill: followUp.dialogPrefill ?? {} };
  }

  if (followUp.kind === "navigate") {
    if (!followUp.path?.trim()) return null;
    return { type: "navigate", path: followUp.path };
  }

  const syntheticMessage = followUpToSyntheticMessage(followUp);
  if (!syntheticMessage) return null;

  if (followUp.kind === "dunning_create") {
    if (!followUp.customerName) return null;
    return {
      type: "dunning",
      syntheticMessage,
      intent: {
        kind: "create",
        customerName: followUp.customerName,
        customerId: followUp.customerId,
        level: followUp.dunningLevel,
      },
    };
  }

  if (followUp.kind === "document_send") {
    if (!followUp.customerId || !followUp.documentId || !followUp.documentType) return null;
    if (!SENDABLE_DOCUMENT_TYPES.includes(followUp.documentType)) return null;
    return {
      type: "document_send",
      syntheticMessage,
      intent: {
        customerId: followUp.customerId,
        customerName: followUp.customerName,
        documentType: followUp.documentType as AtlasSendableDocumentType,
        documentId: followUp.documentId,
        documentNumber: followUp.documentNumber,
      },
    };
  }

  return null;
}
