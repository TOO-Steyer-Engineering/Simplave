/**
 * Wiederverwendbare Tailwind-Fragmente für Finance-KPI-Karten (keine neue Logik).
 */

import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

export const FINANCE_KPI_CARD_CLASS = "ui-stat-card ui-card-hover block";

export const FINANCE_KPI_CARD_WARNING_CLASS = "ui-stat-card ui-card-hover block";

/** Feste Spaltenbreiten für Kunden-/Lieferanten-Listen (table-fixed). */
export const FINANCE_PARTY_LIST_TABLE_CLASS = LIST_TABLE_CLASS;

export const FINANCE_PARTY_LIST_COL_CLASS = {
  id: "w-[100px]",
  name: "w-[280px]",
  central: "w-[88px] whitespace-nowrap",
  vatId: "w-[140px]",
  primaryContact: "w-[240px]",
  status: "w-[100px] whitespace-nowrap",
} as const;

export const FINANCE_PARTY_LIST_COL_WIDTHS = {
  id: 100,
  name: 280,
  central: 88,
  vatId: 140,
  primaryContact: 240,
  status: 100,
} as const;

export const FINANCE_PARTY_LIST_COL_MIN_WIDTHS = {
  id: 72,
  name: 140,
  central: 64,
  vatId: 100,
  primaryContact: 120,
  status: 72,
} as const;

/** Kontaktbuch-Listen. */
export const FINANCE_CONTACT_LIST_COL_WIDTHS = {
  id: 100,
  name: 220,
  primary: 88,
  partyType: 96,
  channels: 88,
  role: 140,
  linkedCompany: 220,
} as const;

export const FINANCE_CONTACT_LIST_COL_MIN_WIDTHS = {
  id: 72,
  name: 120,
  primary: 64,
  partyType: 72,
  channels: 64,
  role: 96,
  linkedCompany: 120,
} as const;

export const FINANCE_CONTACT_LIST_TABLE_CLASS = LIST_TABLE_CLASS;

/** Zahlungsliste. */
export const FINANCE_PAYMENTS_LIST_COL_WIDTHS = {
  paymentDate: 140,
  amount: 120,
  status: 100,
  counterparty: 220,
  invoiceRef: 120,
  reference: 160,
} as const;

export const FINANCE_PAYMENTS_LIST_COL_MIN_WIDTHS = {
  paymentDate: 100,
  amount: 88,
  status: 72,
  counterparty: 120,
  invoiceRef: 80,
  reference: 96,
} as const;

export const FINANCE_PAYMENTS_LIST_TABLE_CLASS = LIST_TABLE_CLASS;

/** Einheitlicher dunkelgrauer Rand für Watchlist-Chips in der Shell-Leiste. */
export const FINANCE_WATCHLIST_SHELL_BORDER_CLASS = "border-[var(--shell-border-strong)]";

/** Feste Spaltenbreiten für Finance-Dokumentlisten (table-fixed). */
export const FINANCE_DOCUMENT_LIST_TABLE_CLASS = LIST_TABLE_CLASS;

export const FINANCE_DOCUMENT_LIST_COL_CLASS = {
  id: "w-[120px]",
  subject: "w-[220px]",
  customer: "w-[220px]",
  status: "w-[120px] whitespace-nowrap",
  date: "w-[110px]",
  amount: "w-[120px] text-right",
  meta: "w-[100px]",
} as const;

export const FINANCE_DOCUMENT_LIST_COL_WIDTHS = {
  id: 120,
  subject: 220,
  customer: 220,
  status: 120,
  date: 110,
  amount: 120,
  meta: 100,
} as const;

export const FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS = {
  id: 80,
  subject: 140,
  customer: 140,
  status: 88,
  date: 88,
  amount: 88,
  meta: 72,
} as const;

/** Belege-&-Dokumente-Hub — gleiche Breiten wie Projekt-Browse (`ProjectsBrowseTable`). */
export const FINANCE_HUB_DOCUMENT_LIST_TABLE_CLASS = LIST_TABLE_CLASS;

export const FINANCE_HUB_DOCUMENT_LIST_COL_CLASS = {
  id: "w-[96px]",
  name: "w-[min(200px,16vw)]",
  date: "w-[96px] whitespace-nowrap",
  amount: "w-[96px] whitespace-nowrap text-right",
  meta: "w-[100px] whitespace-nowrap",
  status: "w-[84px] whitespace-nowrap",
  actions: "w-[148px]",
} as const;

export const FINANCE_HUB_DOCUMENT_LIST_COL_WIDTHS = {
  id: 96,
  name: 200,
  date: 96,
  amount: 96,
  meta: 100,
  status: 84,
  actions: 148,
} as const;

export const FINANCE_HUB_DOCUMENT_LIST_COL_MIN_WIDTHS = {
  id: 64,
  name: 120,
  date: 80,
  amount: 80,
  meta: 72,
  status: 72,
  actions: 104,
} as const;
