"use server";

import { revalidatePath } from "next/cache";
import { Routes } from "@/lib/routes";
import {
  validateReorderKeys,
  validateStatusLabel,
  type TenantTaskStatusCatalogRow,
} from "@/lib/tasks/tenant-task-status-catalog";
import { statusKeyFromLabel } from "@/lib/tasks/tenant-task-status-key";
import {
  ensureAndLoadTenantTaskStatuses,
  mapStatusCatalogRow,
} from "@/lib/tasks/tenant-task-statuses-service";
import { requireSettingsAdmin } from "./require-settings-admin";

function revalidateStatusCatalogPaths() {
  revalidatePath(Routes.settings.access);
  revalidatePath(Routes.settings.accessTaskAssignment);
  revalidatePath(Routes.settings.modules.tasks);
  revalidatePath(Routes.tasks.root);
  revalidatePath(Routes.dashboard);
}

export async function createTenantTaskStatus(
  label: string,
): Promise<{ ok: true; status: TenantTaskStatusCatalogRow } | { ok: false; error: string }> {
  const ctx = await requireSettingsAdmin();
  if (!ctx.ok) return ctx;

  const labelResult = validateStatusLabel(label);
  if (!labelResult.ok) return { ok: false, error: labelResult.error };

  const catalog = await ensureAndLoadTenantTaskStatuses(ctx.supabase, ctx.tenantId);
  const statusKey = statusKeyFromLabel(
    labelResult.label,
    catalog.map((row) => row.statusKey),
  );
  const maxSortOrder = catalog.reduce((max, row) => Math.max(max, row.sortOrder), 0);
  const sortOrder = maxSortOrder + 10;

  const { data, error } = await ctx.supabase
    .from("tenant_task_statuses")
    .insert({
      tenant_id: ctx.tenantId,
      status_key: statusKey,
      label: labelResult.label,
      sort_order: sortOrder,
      kind: "active",
    })
    .select("status_key, label, sort_order, kind")
    .single();

  if (error) return { ok: false, error: error.message };

  revalidateStatusCatalogPaths();
  return { ok: true, status: mapStatusCatalogRow(data) };
}

export async function renameTenantTaskStatus(
  statusKey: string,
  label: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireSettingsAdmin();
  if (!ctx.ok) return ctx;

  const labelResult = validateStatusLabel(label);
  if (!labelResult.ok) return { ok: false, error: labelResult.error };

  const { data, error } = await ctx.supabase
    .from("tenant_task_statuses")
    .update({
      label: labelResult.label,
      updated_at: new Date().toISOString(),
    })
    .eq("tenant_id", ctx.tenantId)
    .eq("status_key", statusKey)
    .select("status_key");

  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "not_found" };

  revalidateStatusCatalogPaths();
  return { ok: true };
}

export async function reorderTenantTaskStatuses(
  keysInOrder: string[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireSettingsAdmin();
  if (!ctx.ok) return ctx;

  const catalog = await ensureAndLoadTenantTaskStatuses(ctx.supabase, ctx.tenantId);
  const reorderCheck = validateReorderKeys(keysInOrder, catalog);
  if (!reorderCheck.ok) return { ok: false, error: reorderCheck.error };

  for (let i = 0; i < keysInOrder.length; i += 1) {
    const { error } = await ctx.supabase
      .from("tenant_task_statuses")
      .update({
        sort_order: (i + 1) * 10,
        updated_at: new Date().toISOString(),
      })
      .eq("tenant_id", ctx.tenantId)
      .eq("status_key", keysInOrder[i]);

    if (error) return { ok: false, error: error.message };
  }

  revalidateStatusCatalogPaths();
  return { ok: true };
}

export async function deleteTenantTaskStatus(
  statusKey: string,
  targetKey: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireSettingsAdmin();
  if (!ctx.ok) return ctx;

  const { data, error } = await ctx.supabase.rpc("delete_tenant_task_status", {
    p_source_key: statusKey,
    p_target_key: targetKey,
  });

  if (error) return { ok: false, error: error.message };

  const result = data as { ok?: boolean; error?: string } | null;
  if (result?.ok !== true) {
    return { ok: false, error: result?.error ?? "error" };
  }

  revalidateStatusCatalogPaths();
  return { ok: true };
}
