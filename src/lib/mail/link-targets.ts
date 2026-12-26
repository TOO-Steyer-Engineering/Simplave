import { calendarEntityHref } from "@/lib/mail/calendar-entity-href";
import { Routes } from "@/lib/routes";

/** Treffer aus mail.search_link_targets_rich (Verknüpfungsauswahl und Info-Karte). */
export type RichLinkTarget = {
  entity_id: string;
  label: string;
  number_value: string | null;
  title: string | null;
  sublabel: string | null;
  customer_id: string | null;
  customer_name: string | null;
  status: string | null;
  doc_date: string | null;
  amount_minor: number | null;
  currency_code: string | null;
  open_orders: number | null;
};

export type LinkSuggestion = { entity_type: string; entity_id: string; reason: string };

/** Belegarten, die sich nach dem verknüpften Kunden filtern lassen. */
export const CUSTOMER_SCOPED_TYPES = new Set(["order", "offer", "invoice", "project"]);

/** Belegarten mit Nummer als Hauptzeile (Monospace). */
export const DOCUMENT_TYPES = new Set(["order", "offer", "invoice"]);

export function linkTargetHref(entityType: string, entityId: string): string | null {
  switch (entityType) {
    case "offer":
      return `${Routes.finance.offers}/${entityId}`;
    case "order":
      return `${Routes.finance.orders}/${entityId}`;
    case "invoice":
      return `${Routes.finance.invoicesCore}/${entityId}`;
    default:
      return calendarEntityHref(entityType, entityId);
  }
}

/** i18n-Schlüssel des Status je Belegart, sonst null. */
export function linkTargetStatusKey(entityType: string, status: string | null): string | null {
  if (!status) return null;
  if (entityType === "order") return `financeOrders.status.${status}`;
  if (entityType === "offer") return `financeOffers.status.${status}`;
  if (entityType === "invoice") return `financeInvoices.status.${status}`;
  return null;
}

export function formatLinkAmount(minor: number | null, currency: string | null, locale: string): string | null {
  if (minor == null || !currency) return null;
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency}`;
  }
}

export function formatLinkDate(iso: string | null, locale: string): string | null {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString(locale, { timeZone: "UTC" });
}
