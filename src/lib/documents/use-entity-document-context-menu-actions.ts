"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import { useEntityDocumentCreateOptional } from "@/components/documents/EntityDocumentCreateProvider";
import type { DocumentTaskType } from "@/lib/ai/document-task-types";
import { useAiChatBridgeOptional } from "@/lib/ai/ai-chat-bridge-context";
import {
  buildDocumentTaskSeedEntities,
  buildDocumentTaskSeedMessage,
  buildFinanceDocumentCreateDefaults,
  canCreateSalesDocuments,
  entityDocumentPlatformPrefillHref,
  financeDunningHandoverHrefForCustomer,
  type EntityDocumentContext,
  type EntityDocumentMenuCapabilities,
} from "@/lib/documents/entity-document-context";
import type { FinanceCoreDocumentKind } from "@/lib/finance/finance-core-document-kind";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { useT } from "@/i18n/useT";

const AI_TASK_TYPES: DocumentTaskType[] = ["offer", "order", "invoice", "credit_note"];

const CREATE_KINDS: FinanceCoreDocumentKind[] = [
  "offer",
  "order",
  "invoice",
  "credit_note",
];

function createKindLabelKey(kind: FinanceCoreDocumentKind): string {
  switch (kind) {
    case "offer":
      return "documentsContextMenu.createOffer";
    case "order":
      return "documentsContextMenu.createOrder";
    case "invoice":
      return "documentsContextMenu.createInvoice";
    case "credit_note":
      return "documentsContextMenu.createCreditNote";
    case "dunning":
      return "documentsContextMenu.createDunning";
  }
}

function aiKindLabelKey(kind: DocumentTaskType): string {
  switch (kind) {
    case "offer":
      return "documentsContextMenu.aiOffer";
    case "order":
      return "documentsContextMenu.aiOrder";
    case "invoice":
      return "documentsContextMenu.aiInvoice";
    case "credit_note":
      return "documentsContextMenu.aiCreditNote";
  }
}

export function buildEntityDocumentContextMenuAction(input: {
  ctx: EntityDocumentContext;
  capabilities: EntityDocumentMenuCapabilities;
  t: (key: string) => string;
  onUpload: () => void;
  onCreate: (kind: FinanceCoreDocumentKind) => void;
  onCreateDunning: () => void;
  onAiCreate: (taskType: DocumentTaskType) => void;
  hasDocumentCreate: boolean;
  hasAiBridge: boolean;
}): ListTableRowAction | null {
  const {
    ctx,
    capabilities,
    t,
    onUpload,
    onCreate,
    onCreateDunning,
    onAiCreate,
    hasDocumentCreate,
    hasAiBridge,
  } = input;

  const children: ListTableRowAction[] = [];
  const hasSalesCustomer = canCreateSalesDocuments(ctx);

  if (capabilities.canAccessDocuments) {
    children.push({
      id: "doc-upload",
      label: t("documentsContextMenu.upload"),
      onSelect: onUpload,
    });
  }

  if (capabilities.canWriteFinance) {
    if (hasSalesCustomer && hasDocumentCreate) {
      for (const kind of CREATE_KINDS) {
        children.push({
          id: `doc-create-${kind}`,
          label: t(createKindLabelKey(kind)),
          onSelect: () => onCreate(kind),
          separatorBefore: kind === "offer",
        });
      }

      if (ctx.entityType === "customer") {
        children.push({
          id: "doc-create-dunning",
          label: t("documentsContextMenu.createDunning"),
          onSelect: onCreateDunning,
        });
      }
    } else if (
      capabilities.canWriteFinance &&
      !hasSalesCustomer &&
      (ctx.entityType === "project" || ctx.entityType === "contact")
    ) {
      children.push({
        id: "doc-no-customer",
        label: t("documentsContextMenu.noCustomer"),
        disabled: true,
        separatorBefore: true,
      });
    }
  }

  if (capabilities.canUseAiAssist && hasSalesCustomer && hasAiBridge) {
    const aiChildren: ListTableRowAction[] = AI_TASK_TYPES.map((taskType, index) => ({
      id: `doc-ai-${taskType}`,
      label: t(aiKindLabelKey(taskType)),
      onSelect: () => onAiCreate(taskType),
      separatorBefore: index === 0,
    }));

    children.push({
      id: "doc-ai-group",
      label: t("documentsContextMenu.aiGroup"),
      children: aiChildren,
      separatorBefore: true,
    });
  }

  if (children.length === 0) return null;

  return {
    id: "doc-group",
    label: t("documentsContextMenu.group"),
    children,
    separatorBefore: true,
  };
}

export function useEntityDocumentContextMenuAction(
  ctx: EntityDocumentContext,
  capabilities: EntityDocumentMenuCapabilities,
): ListTableRowAction | null {
  const t = useT();
  const router = useRouter();
  const documentCreate = useEntityDocumentCreateOptional();
  const aiBridge = useAiChatBridgeOptional();

  const onUpload = useCallback(() => {
    router.push(entityDocumentPlatformPrefillHref(ctx));
  }, [ctx, router]);

  const onCreate = useCallback(
    (kind: FinanceCoreDocumentKind) => {
      documentCreate?.openDocumentCreate(kind, buildFinanceDocumentCreateDefaults(ctx));
    },
    [ctx, documentCreate],
  );

  const onCreateDunning = useCallback(() => {
    router.push(financeDunningHandoverHrefForCustomer(ctx));
  }, [ctx, router]);

  const onAiCreate = useCallback(
    (taskType: DocumentTaskType) => {
      aiBridge?.startDocumentTask(
        taskType,
        buildDocumentTaskSeedMessage(ctx, taskType),
        buildDocumentTaskSeedEntities(ctx),
      );
    },
    [aiBridge, ctx],
  );

  return useMemo(
    () =>
      buildEntityDocumentContextMenuAction({
        ctx,
        capabilities,
        t,
        onUpload,
        onCreate,
        onCreateDunning,
        onAiCreate,
        hasDocumentCreate: Boolean(documentCreate),
        hasAiBridge: Boolean(aiBridge),
      }),
    [
      aiBridge,
      capabilities,
      ctx,
      documentCreate,
      onAiCreate,
      onCreate,
      onCreateDunning,
      onUpload,
      t,
    ],
  );
}

/** Mehrere Kontext-Aktionen (aktuell eine Gruppe) für Tabellenzeilen. */
export function useEntityDocumentContextMenuActions(
  ctx: EntityDocumentContext,
  capabilities: EntityDocumentMenuCapabilities,
): ListTableRowAction[] {
  const group = useEntityDocumentContextMenuAction(ctx, capabilities);
  return group ? [group] : [];
}

/** Zeilenkomponente — erlaubt Hook-Nutzung pro Tabellenzeile. */
export function useEntityDocumentRowActions(
  baseActions: ListTableRowAction[],
  ctx: EntityDocumentContext,
  capabilities: EntityDocumentMenuCapabilities,
): ListTableRowAction[] {
  const docGroup = useEntityDocumentContextMenuAction(ctx, capabilities);
  return useMemo(() => {
    if (!docGroup) return baseActions;
    return [...baseActions, docGroup];
  }, [baseActions, docGroup]);
}
