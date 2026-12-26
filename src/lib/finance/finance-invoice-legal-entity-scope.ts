/**
 * Ausgangsrechnungen im Rechtsträger-Umfang: Standort-Brücke, direktes legal_entity_id,
 * oder (Einzel-Rechtsträger) Kundenrechnungen ohne explizite Zuordnung.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeFinanceCurrencyCode } from "./finance-currency-aggregation";
import type { BudgetVsActualFilters } from "./budget-vs-actual-service";

export type InvoiceLegalEntityScopeRow = {
  id: string;
  project_id: string | null;
  total_cents: number;
  currency_code: string;
  issue_date: string | null;
  created_at: string | null;
  status: string;
};

export async function loadLocationIdsForLegalEntity(
  supabase: SupabaseClient,
  tenantId: string,
  legalEntityId: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from("locations")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("legal_entity_id", legalEntityId);
  if (error) throw error;
  return (data ?? []).map((r) => r.id as string);
}

async function tenantHasSingleActiveLegalEntity(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<boolean> {
  const { count, error } = await supabase
    .from("hr_core_legal_entities")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("is_active", true);
  if (error) throw error;
  return count === 1;
}

function mapInvoiceRow(r: {
  id: string;
  project_id: string | null;
  total_cents: number | null;
  currency_code: string | null;
  issue_date: string | null;
  created_at: string | null;
  status: string;
}): InvoiceLegalEntityScopeRow {
  return {
    id: r.id,
    project_id: r.project_id,
    total_cents: Number(r.total_cents ?? 0),
    currency_code: normalizeFinanceCurrencyCode(r.currency_code),
    issue_date: r.issue_date,
    created_at: r.created_at,
    status: r.status,
  };
}

type ScopeQueryOptions = {
  statuses?: readonly string[];
  issueDateGte?: string;
  issueDateLt?: string;
  issueDateRequired?: boolean;
};

function applyInvoiceScopeFilters(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  q: any,
  filters: BudgetVsActualFilters,
  options?: ScopeQueryOptions,
) {
  let query = q.eq("tenant_id", filters.tenantId);
  if (filters.projectId) {
    query = query.eq("project_id", filters.projectId);
  }
  if (options?.statuses?.length) {
    query = query.in("status", [...options.statuses]);
  }
  if (options?.issueDateRequired) {
    query = query.not("issue_date", "is", null);
  }
  if (options?.issueDateGte) {
    query = query.gte("issue_date", options.issueDateGte);
  }
  if (options?.issueDateLt) {
    query = query.lt("issue_date", options.issueDateLt);
  }
  return query;
}

/** Lädt Rechnungen für den gewählten Rechtsträger (dedupliziert über id). */
export async function loadInvoicesInLegalEntityScope(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  locationIds: string[],
  options?: ScopeQueryOptions & { includeUnassignedForSingleLe?: boolean },
): Promise<InvoiceLegalEntityScopeRow[]> {
  const select =
    "id, project_id, total_cents, currency_code, issue_date, created_at, status";
  const seen = new Set<string>();
  const merged: InvoiceLegalEntityScopeRow[] = [];

  const pushRows = (rows: InvoiceLegalEntityScopeRow[]) => {
    for (const row of rows) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      merged.push(row);
    }
  };

  if (locationIds.length > 0) {
    const { data, error } = await applyInvoiceScopeFilters(
      supabase.from("finance_invoices").select(select).in("location_id", locationIds),
      filters,
      options,
    );
    if (error) throw error;
    pushRows((data ?? []).map(mapInvoiceRow));
  }

  const { data: leRows, error: leErr } = await applyInvoiceScopeFilters(
    supabase
      .from("finance_invoices")
      .select(select)
      .eq("legal_entity_id", filters.legalEntityId),
    filters,
    options,
  );
  if (leErr) throw leErr;
  pushRows((leRows ?? []).map(mapInvoiceRow));

  const includeUnassigned =
    options?.includeUnassignedForSingleLe ??
    (await tenantHasSingleActiveLegalEntity(supabase, filters.tenantId));

  if (includeUnassigned) {
    const { data: unassigned, error: unErr } = await applyInvoiceScopeFilters(
      supabase
        .from("finance_invoices")
        .select(select)
        .is("location_id", null)
        .is("legal_entity_id", null),
      filters,
      options,
    );
    if (unErr) throw unErr;
    pushRows((unassigned ?? []).map(mapInvoiceRow));
  }

  return merged;
}
