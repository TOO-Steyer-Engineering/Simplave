import { Routes } from "@/lib/routes";

/** Freie Themen / Reminder – nur Label, keine Entity-ID */
export const TEXT_ONLY_TASK_LINK_TYPES = [
  "general",
  "reminder",
  "operations",
  "it",
  "compliance",
] as const;

export type TextOnlyTaskLinkType = (typeof TEXT_ONLY_TASK_LINK_TYPES)[number];

export const ENTITY_TASK_LINK_TYPES = [
  "project",
  "work_collection",
  "finance_customer",
  "finance_offer",
  "finance_order",
  "finance_invoice",
  "finance_vendor",
  "hr_employee",
  "mail_message",
] as const;

export type EntityTaskLinkType = (typeof ENTITY_TASK_LINK_TYPES)[number];

export const TENANT_TASK_LINK_TYPES = [
  ...TEXT_ONLY_TASK_LINK_TYPES,
  ...ENTITY_TASK_LINK_TYPES,
] as const;

export type TenantTaskLinkType = (typeof TENANT_TASK_LINK_TYPES)[number];

/**
 * Reihenfolge im Bezug-Typ-Dropdown. `mail_message` fehlt bewusst: die
 * Verknuepfung entsteht aus der E-Mail heraus ("Aufgabe erstellen"), nicht
 * ueber ein Dropdown — sonst muessten Betreffzeilen an Nutzer ohne
 * Mail-Berechtigung ausgeliefert werden.
 */
export const TASK_LINK_TYPE_SELECT_ORDER: TenantTaskLinkType[] = [
  "general",
  "reminder",
  "operations",
  "it",
  "compliance",
  "project",
  "finance_customer",
  "finance_offer",
  "finance_order",
  "finance_invoice",
  "finance_vendor",
  "hr_employee",
];

export function isTextOnlyTaskLinkType(type: string | null | undefined): boolean {
  if (!type) return false;
  return (TEXT_ONLY_TASK_LINK_TYPES as readonly string[]).includes(type);
}

/**
 * Bezug, der nicht ueber das Dropdown entsteht (aktuell nur `mail_message`):
 * Typ und Label kommen von aussen und bleiben beim Bearbeiten unveraendert.
 */
export function isExternalTaskLinkType(type: string | null | undefined): boolean {
  if (!type) return false;
  return !(TASK_LINK_TYPE_SELECT_ORDER as string[]).includes(type);
}

/** Anzeige-Label beim Speichern: Freitext, Registry-Eintrag oder bestehendes Label. */
export function resolveTaskLinkLabel(
  linkType: string,
  linkId: string,
  linkLabel: string,
  linkOptions: Array<{ type: string; id: string; label: string }>,
): string | null {
  if (!linkType) return null;
  if (isTextOnlyTaskLinkType(linkType) || isExternalTaskLinkType(linkType)) {
    return linkLabel.trim() || null;
  }
  const selected = linkOptions.find((option) => option.type === linkType && option.id === linkId);
  return selected?.label ?? null;
}

export function tenantTaskLinkedEntityHref(
  linkType: string | null | undefined,
  entityId: string | null | undefined,
): string | null {
  if (!linkType || !entityId || isTextOnlyTaskLinkType(linkType)) return null;
  switch (linkType as EntityTaskLinkType) {
    case "project":
      return Routes.projects.project(entityId);
    case "work_collection":
      return Routes.collections.collection(entityId);
    case "finance_customer":
      return Routes.finance.customer(entityId);
    case "finance_offer":
      return `${Routes.finance.offers}/${entityId}`;
    case "finance_order":
      return `${Routes.finance.orders}/${entityId}`;
    case "finance_invoice":
      return Routes.finance.invoice(entityId);
    case "finance_vendor":
      return Routes.finance.vendor(entityId);
    case "hr_employee":
      return Routes.hr.employee(entityId);
    case "mail_message":
      return `${Routes.mail.root}?message=${encodeURIComponent(entityId)}`;
    default:
      return null;
  }
}

export function tenantTaskLinkTypeLabelKey(linkType: string): string {
  return `dashboard.tasks.linkTypes.${linkType}`;
}

export function formatTaskLinkedDisplay(
  linkType: string | null | undefined,
  linkLabel: string | null | undefined,
  t: (key: string) => string,
): string | null {
  if (!linkType || !linkLabel) return null;
  if (isTextOnlyTaskLinkType(linkType)) {
    return `${t(tenantTaskLinkTypeLabelKey(linkType))}: ${linkLabel}`;
  }
  return linkLabel;
}
