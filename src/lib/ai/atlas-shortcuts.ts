/**
 * Atlas-Shortcuts: vordefinierte Aktionen mit strukturiertem Intent (ohne LLM-Raten).
 */

import type { AtlasDomain } from "@/lib/ai/atlas-domains";
import type { AtlasRouteKind } from "@/lib/ai/atlas-router";
import type { DocumentTaskType } from "@/lib/ai/document-task-types";
import type { AtlasDialogId } from "@/lib/ai/atlas-follow-up";

export type AtlasShortcutId =
  | "urgent_dunnings"
  | "open_dunnings"
  | "prepare_dunning"
  | "open_invoices"
  | "open_offers"
  | "open_orders"
  | "open_deliveries"
  | "open_procurement"
  | "finance_overview"
  | "open_projects"
  | "overdue_milestones"
  | "whats_due_today"
  | "hr_team"
  | "contact_directory"
  | "create_invoice"
  | "create_offer"
  | "create_order"
  | "create_credit_note"
  | "create_task"
  | "open_mail"
  | "open_tasks"
  | "open_notes"
  | "open_calendar";

export type AtlasShortcutGroup = "finance" | "projects" | "create" | "contacts" | "everyday";

export type AtlasShortcut = {
  id: AtlasShortcutId;
  group: AtlasShortcutGroup;
  labelKey: string;
  userMessageKey: string;
  kind: AtlasRouteKind;
  domains?: AtlasDomain[];
  documentType?: DocumentTaskType;
  /** Client-Kurzschluss: öffnet direkt einen vorausgefüllten Dialog statt eines Chat-Flows (AS1.5). */
  clientDialog?: AtlasDialogId;
};

export const ATLAS_SHORTCUT_GROUPS: AtlasShortcutGroup[] = [
  "everyday",
  "finance",
  "projects",
  "create",
  "contacts",
];

export const ATLAS_SHORTCUTS: AtlasShortcut[] = [
  // Finanzen
  {
    id: "urgent_dunnings",
    group: "finance",
    labelKey: "dashboard.aiAssistant.shortcuts.urgentDunnings",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.urgentDunnings",
    kind: "research",
    domains: ["dunning"],
  },
  {
    id: "open_dunnings",
    group: "finance",
    labelKey: "dashboard.aiAssistant.shortcuts.openDunnings",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.openDunnings",
    kind: "research",
    domains: ["dunning"],
  },
  {
    id: "prepare_dunning",
    group: "finance",
    labelKey: "dashboard.aiAssistant.shortcuts.prepareDunning",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.prepareDunning",
    kind: "research",
    domains: ["dunning"],
  },
  {
    id: "open_invoices",
    group: "finance",
    labelKey: "dashboard.aiAssistant.shortcuts.openInvoices",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.openInvoices",
    kind: "research",
    domains: ["invoices"],
  },
  {
    id: "open_offers",
    group: "finance",
    labelKey: "dashboard.aiAssistant.shortcuts.openOffers",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.openOffers",
    kind: "research",
    domains: ["offers"],
  },
  {
    id: "open_orders",
    group: "finance",
    labelKey: "dashboard.aiAssistant.shortcuts.openOrders",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.openOrders",
    kind: "research",
    domains: ["orders"],
  },
  {
    id: "open_deliveries",
    group: "finance",
    labelKey: "dashboard.aiAssistant.shortcuts.openDeliveries",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.openDeliveries",
    kind: "research",
    domains: ["deliveries"],
  },
  {
    id: "open_procurement",
    group: "finance",
    labelKey: "dashboard.aiAssistant.shortcuts.openProcurement",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.openProcurement",
    kind: "research",
    domains: ["procurement"],
  },
  {
    id: "finance_overview",
    group: "finance",
    labelKey: "dashboard.aiAssistant.shortcuts.financeOverview",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.financeOverview",
    kind: "research",
    domains: ["overview"],
  },
  // Projekte
  {
    id: "whats_due_today",
    group: "projects",
    labelKey: "dashboard.aiAssistant.shortcuts.whatsDueToday",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.whatsDueToday",
    kind: "research",
    domains: ["overview"],
  },
  {
    id: "open_projects",
    group: "projects",
    labelKey: "dashboard.aiAssistant.shortcuts.openProjects",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.openProjects",
    kind: "research",
    domains: ["projects"],
  },
  {
    id: "overdue_milestones",
    group: "projects",
    labelKey: "dashboard.aiAssistant.shortcuts.overdueMilestones",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.overdueMilestones",
    kind: "research",
    domains: ["projects"],
  },
  // Erstellen
  {
    id: "create_offer",
    group: "create",
    labelKey: "dashboard.aiAssistant.shortcuts.createOffer",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.createOffer",
    kind: "document_create",
    documentType: "offer",
  },
  {
    id: "create_order",
    group: "create",
    labelKey: "dashboard.aiAssistant.shortcuts.createOrder",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.createOrder",
    kind: "document_create",
    documentType: "order",
  },
  {
    id: "create_invoice",
    group: "create",
    labelKey: "dashboard.aiAssistant.shortcuts.createInvoice",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.createInvoice",
    kind: "document_create",
    documentType: "invoice",
  },
  {
    id: "create_credit_note",
    group: "create",
    labelKey: "dashboard.aiAssistant.shortcuts.createCreditNote",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.createCreditNote",
    kind: "document_create",
    documentType: "credit_note",
  },
  {
    id: "create_task",
    group: "create",
    labelKey: "dashboard.aiAssistant.shortcuts.createTask",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.createTask",
    kind: "research",
    domains: ["overview"],
    clientDialog: "task_create",
  },
  // Kontakte
  {
    id: "contact_directory",
    group: "contacts",
    labelKey: "dashboard.aiAssistant.shortcuts.contactDirectory",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.contactDirectory",
    kind: "contact_directory",
  },
  {
    id: "hr_team",
    group: "contacts",
    labelKey: "dashboard.aiAssistant.shortcuts.hrTeam",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.hrTeam",
    kind: "research",
    domains: ["hr"],
  },
  {
    id: "open_mail",
    group: "everyday",
    labelKey: "dashboard.aiAssistant.shortcuts.openMail",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.openMail",
    kind: "research",
    domains: ["mail"],
  },
  {
    id: "open_tasks",
    group: "everyday",
    labelKey: "dashboard.aiAssistant.shortcuts.openTasks",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.openTasks",
    kind: "research",
    domains: ["tasks"],
  },
  {
    id: "open_notes",
    group: "everyday",
    labelKey: "dashboard.aiAssistant.shortcuts.openNotes",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.openNotes",
    kind: "research",
    domains: ["notes"],
  },
  {
    id: "open_calendar",
    group: "everyday",
    labelKey: "dashboard.aiAssistant.shortcuts.openCalendar",
    userMessageKey: "dashboard.aiAssistant.shortcuts.prompts.openCalendar",
    kind: "research",
    domains: ["calendar"],
  },
];

const SHORTCUT_BY_ID = new Map(ATLAS_SHORTCUTS.map((s) => [s.id, s]));

export function getAtlasShortcut(id: string): AtlasShortcut | undefined {
  return SHORTCUT_BY_ID.get(id as AtlasShortcutId);
}

export function getAtlasShortcutsForGroup(group: AtlasShortcutGroup): AtlasShortcut[] {
  return ATLAS_SHORTCUTS.filter((shortcut) => shortcut.group === group);
}

export function shortcutToClassifiedIntent(shortcut: AtlasShortcut) {
  return {
    kind: shortcut.kind,
    domains: shortcut.domains ?? [],
    documentType: shortcut.documentType,
    confidence: 1,
    source: "heuristic" as const,
  };
}
