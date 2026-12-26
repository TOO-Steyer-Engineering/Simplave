/**
 * Kanonische AP-/Verbindlichkeitsdomäne (Lieferanten).
 * Siehe docs/finance/AP_OPEN_ITEMS_DEFINITION.md — nicht zu verwechseln mit AR (open-items-service).
 */

export const ACCOUNTS_PAYABLE_STATUSES = [
  "draft",
  "open",
  "partially_paid",
  "paid",
  "void",
] as const;

export type AccountsPayableStatus = (typeof ACCOUNTS_PAYABLE_STATUSES)[number];

/**
 * Fälligkeits-Slices für offene Verbindlichkeiten.
 * `no_due_date`: kein gültiges Kalenderdatum `due_date` — nicht als überfällig werten (vgl. Foundation-Doku).
 */
export type AccountsPayableDueSlice = "not_due" | "due_today" | "overdue" | "no_due_date";

/** Aging nur für überfällige Posten (Tage nach Fälligkeit), analog Receivables-Buckets. */
export type AccountsPayableAgingBucket = "current" | "1_30" | "31_60" | "61_90" | "90_plus";

export type AccountsPayableRow = {
  id: string;
  tenantId: string;
  legalEntityId: string | null;
  vendorId: string;
  vendorInvoiceNumber: string;
  issueDate: string;
  dueDate: string;
  currencyCode: string;
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
  paidMinor: number;
  remainingMinor: number;
  status: AccountsPayableStatus;
  sourceType: string | null;
  sourceDocumentId: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  vendorName: string | null;
  vendorNumber: string | null;
  /** FPCF1: optional explicit project allocation; null = not project-tagged on the AP row. */
  projectId: string | null;
};

export type AccountsPayableFilters = {
  vendorId?: string;
  legalEntityId?: string;
  /** `__none__` = ohne Projektzuordnung */
  projectId?: string;
  /** Exakter Match auf Lieferanten-Rechnungsnummer (Spaltenfilter). */
  vendorInvoiceQ?: string;
  status?: AccountsPayableStatus;
  /** due_date >= from (YYYY-MM-DD) */
  dueFrom?: string;
  /** due_date <= to */
  dueTo?: string;
  search?: string;
  limit?: number;
  /** Nur Posten mit offenem Rest im KPI-Sinne (open/partially_paid, remaining > 0). */
  openLiabilityOnly?: boolean;
  /** Filter auf Fälligkeits-Slice; erfordert Auswertungsdatum (default: heute UTC). */
  dueSlice?: AccountsPayableDueSlice;
  /** Filter auf Aging-Bucket; nicht-fällig = current. */
  agingBucket?: AccountsPayableAgingBucket;
  /** Stichtag YYYY-MM-DD für dueSlice/agingBucket */
  evaluationDate?: string;
};

export type AccountsPayableAggregates = {
  /** Summe remaining für gültiges due_date > heute (noch nicht fällig). */
  openTotalMinor: number;
  /** Summe remaining für due_date = heute. */
  dueTodayTotalMinor: number;
  /** Summe remaining für gültiges due_date < heute. */
  overdueTotalMinor: number;
  /** Summe remaining ohne gültiges Fälligkeitsdatum (offen, nicht über „due“ klassifizierbar). */
  noDueDateTotalMinor: number;
  openCount: number;
  dueTodayCount: number;
  overdueCount: number;
  noDueDateCount: number;
};

/** Optionen für Bestands-Aggregate (nur `finance_accounts_payable`). */
export type AccountsPayableAggregateOptions = {
  evaluationDate?: string;
  vendorId?: string;
  legalEntityId?: string;
  status?: AccountsPayableStatus;
};

export type AccountsPayableAgingSummary = {
  bucket: AccountsPayableAgingBucket;
  count: number;
  sumRemainingMinor: number;
};
