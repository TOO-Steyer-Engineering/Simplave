import type { DocumentTaskType } from "@/lib/ai/document-task-types";
import type { ResolvedEntities } from "@/lib/ai/document-task-types";
import type { FinanceCoreDocumentKind } from "@/lib/finance/finance-core-document-kind";
import { financeCoreDocumentFullPageHref } from "@/lib/finance/finance-core-document-kind";
import type { FinanceDocumentCreateDefaults } from "@/lib/finance/finance-document-create-types";
import { Routes, financeDunningNewHandover } from "@/lib/routes";

export type EntityDocumentContext =
  | {
      entityType: "customer";
      entityId: string;
      customerId: string;
      displayName: string;
    }
  | {
      entityType: "project";
      entityId: string;
      customerId?: string | null;
      displayName: string;
      customerName?: string | null;
    }
  | {
      entityType: "contact";
      entityId: string;
      customerId?: string | null;
      displayName: string;
      customerName?: string | null;
    }
  | {
      entityType: "vendor";
      entityId: string;
      displayName: string;
    }
  | {
      entityType: "employee";
      entityId: string;
      displayName: string;
    };

export type EntityDocumentMenuCapabilities = {
  canWriteFinance: boolean;
  canUseAiAssist: boolean;
  canAccessDocuments: boolean;
};

export function entityDocumentPlatformPrefillHref(ctx: EntityDocumentContext): string {
  const params = new URLSearchParams({
    prefillPrimaryType: ctx.entityType,
    prefillPrimaryId: ctx.entityId,
  });
  return `${Routes.documentsPlatform.root}?${params.toString()}`;
}

export function resolveEntityCustomerId(ctx: EntityDocumentContext): string | null {
  if (ctx.entityType === "customer") return ctx.customerId;
  if ("customerId" in ctx && ctx.customerId) return ctx.customerId;
  return null;
}

export function canCreateSalesDocuments(ctx: EntityDocumentContext): boolean {
  return resolveEntityCustomerId(ctx) !== null;
}

const TASK_TYPE_LABELS_DE: Record<DocumentTaskType, string> = {
  offer: "Angebot",
  order: "Auftrag",
  invoice: "Rechnung",
  credit_note: "Gutschrift",
};

export function buildDocumentTaskSeedMessage(
  ctx: EntityDocumentContext,
  taskType: DocumentTaskType,
): string {
  const docLabel = TASK_TYPE_LABELS_DE[taskType];
  const customerName =
    ctx.entityType === "customer"
      ? ctx.displayName
      : "customerName" in ctx
        ? ctx.customerName?.trim() || null
        : null;

  if (ctx.entityType === "project") {
    const parts = [`Erstelle ein ${docLabel}`];
    if (customerName) parts.push(`für Kunde ${customerName}`);
    parts.push(`(Projekt: ${ctx.displayName})`);
    return parts.join(" ");
  }

  if (customerName) {
    return `Erstelle ein ${docLabel} für Kunde ${customerName}`;
  }

  return `Erstelle ein ${docLabel} für ${ctx.displayName}`;
}

export function buildDocumentTaskSeedEntities(ctx: EntityDocumentContext): ResolvedEntities {
  const customerId = resolveEntityCustomerId(ctx);
  const resolved: ResolvedEntities = {};

  if (customerId) {
    resolved.customer_id = customerId;
    const customerName =
      ctx.entityType === "customer"
        ? ctx.displayName
        : "customerName" in ctx
          ? ctx.customerName ?? undefined
          : undefined;
    if (customerName) resolved.customer_name = customerName;
  }

  if (ctx.entityType === "project") {
    resolved.project_id = ctx.entityId;
    resolved.project_name = ctx.displayName;
  }

  return resolved;
}

export function financeCoreDocumentCreatedHref(
  kind: FinanceCoreDocumentKind,
  id: string,
): string {
  if (kind === "invoice") {
    const params = new URLSearchParams({ highlight: id });
    return `${Routes.finance.invoicesCore}?${params.toString()}`;
  }
  const detail = financeCoreDocumentFullPageHref(kind, id);
  return detail ?? Routes.finance.invoicesCore;
}

export function buildProjectNotesInternal(ctx: EntityDocumentContext): string | null {
  if (ctx.entityType !== "project") return null;
  return `Projekt: ${ctx.displayName}`;
}

export function buildFinanceDocumentCreateDefaults(
  ctx: EntityDocumentContext,
): FinanceDocumentCreateDefaults {
  const customerId = resolveEntityCustomerId(ctx);
  return {
    customerId: customerId ?? undefined,
    notesInternal: buildProjectNotesInternal(ctx) ?? undefined,
  };
}

export function financeDunningHandoverHrefForCustomer(_ctx: EntityDocumentContext): string {
  return financeDunningNewHandover("receivables");
}

const SALES_DOCUMENT_KINDS: FinanceCoreDocumentKind[] = [
  "offer",
  "order",
  "invoice",
  "credit_note",
  "dunning",
];

export const ENTITY_SALES_DOCUMENT_KINDS = SALES_DOCUMENT_KINDS;

export const ENTITY_AI_DOCUMENT_TASK_TYPES: DocumentTaskType[] = [
  "offer",
  "order",
  "invoice",
  "credit_note",
];
