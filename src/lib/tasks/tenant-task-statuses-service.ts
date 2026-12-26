import type { SupabaseClient } from "@supabase/supabase-js";
import {
  TENANT_TASK_STATUS_KINDS,
  catalogStatusKind,
  type TenantTaskStatusCatalogRow,
  type TenantTaskStatusKind,
} from "./tenant-task-status-catalog";

type StatusCatalogDbRow = {
  status_key: string;
  label: string;
  sort_order: number;
  kind: string;
};

function isKnownStatusKind(kind: string): kind is TenantTaskStatusKind {
  return (TENANT_TASK_STATUS_KINDS as readonly string[]).includes(kind);
}

export function mapStatusCatalogRow(row: StatusCatalogDbRow): TenantTaskStatusCatalogRow {
  return {
    statusKey: row.status_key,
    label: row.label,
    sortOrder: row.sort_order,
    kind: row.kind as TenantTaskStatusKind,
  };
}

export function completedAtForStatus(
  status: string,
  catalog: readonly TenantTaskStatusCatalogRow[],
  nowIso: string,
): string | null {
  return catalogStatusKind(status, catalog) === "done" ? nowIso : null;
}

function throwQueryError(error: { message: string }): never {
  throw error instanceof Error ? error : new Error(error.message);
}

export function catalogRowsOrThrow(
  error: { message: string } | null,
  data: unknown[] | null,
): unknown[] {
  if (error) throwQueryError(error);
  return data ?? [];
}

export async function ensureTenantTaskStatuses(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<void> {
  const { error } = await supabase.rpc("seed_tenant_task_statuses_for_tenant", {
    p_tenant_id: tenantId,
  });
  if (error) throwQueryError(error);
}

export async function loadTenantTaskStatuses(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<TenantTaskStatusCatalogRow[]> {
  const { data, error } = await supabase
    .from("tenant_task_statuses")
    .select("status_key, label, sort_order, kind")
    .eq("tenant_id", tenantId)
    .order("sort_order", { ascending: true });

  const rows = catalogRowsOrThrow(error, data) as StatusCatalogDbRow[];

  const catalog: TenantTaskStatusCatalogRow[] = [];
  for (const row of rows) {
    if (!isKnownStatusKind(row.kind)) continue;
    catalog.push(mapStatusCatalogRow(row));
  }
  return catalog;
}

export async function ensureAndLoadTenantTaskStatuses(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<TenantTaskStatusCatalogRow[]> {
  await ensureTenantTaskStatuses(supabase, tenantId);
  return loadTenantTaskStatuses(supabase, tenantId);
}
