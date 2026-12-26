"use server";

import { createClient } from "@/lib/database/server";
import {
  validateOperationChangePackage,
  summarizeOperationChangePackage,
  computeRolloutReadiness,
  canActivateChangePackage,
  summarizeRollbackReferences,
} from "@/lib/documents/document-operations-change-engine";
import {
  mapToReleaseCard,
  mapPackageItemToListRow,
  mapToRolloutTimeline,
  mapToAdminSummaryPanel,
} from "@/lib/documents/document-operations-change-view-model";
import type {
  OperationChangePackage,
  OperationChangePackageItem,
  OperationChangeEvent,
} from "@/lib/documents/document-operations-change-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

async function emitChangeEvent(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  packageId: string,
  eventType: string,
  payload: Record<string, unknown>,
  actorType: string,
  actorLabel: string
) {
  await supabase.schema("finance").from("operation_change_events").insert({
    tenant_id: tenantId,
    package_id: packageId,
    event_type: eventType,
    payload,
    actor_type: actorType,
    actor_label: actorLabel,
  });
}

export async function createOperationChangePackage(input: {
  packageCode: string;
  title: string;
  releaseNotes?: Record<string, unknown>;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .schema("finance")
    .from("operation_change_packages")
    .insert({
      tenant_id: tenantId,
      package_code: input.packageCode,
      title: input.title,
      status: "draft",
      release_notes: input.releaseNotes ?? {},
      activation_window: {},
      rollback_reference: {},
      created_by: user?.user?.id ?? null,
    })
    .select("id")
    .single();
  if (error) return { success: false, error: error.message };
  if (data?.id) {
    await emitChangeEvent(supabase, tenantId, data.id, "created", {}, "internal", "system");
  }
  return { success: true, id: data?.id };
}

export async function updateOperationChangePackage(
  id: string,
  input: Partial<{ title: string; releaseNotes: Record<string, unknown>; activationWindow: Record<string, unknown>; rollbackReference: Record<string, unknown> }>
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase
    .schema("finance")
    .from("operation_change_packages")
    .update({
      ...(input.title != null && { title: input.title }),
      ...(input.releaseNotes != null && { release_notes: input.releaseNotes }),
      ...(input.activationWindow != null && { activation_window: input.activationWindow }),
      ...(input.rollbackReference != null && { rollback_reference: input.rollbackReference }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationChangePackage(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase
    .schema("finance")
    .from("operation_change_packages")
    .update({ status: "archived", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  await emitChangeEvent(supabase, tenantId, id, "archived", {}, "internal", "system");
  return { success: true };
}

export async function addOperationChangePackageItem(
  packageId: string,
  input: {
    itemOrder: number;
    itemDomain: string;
    itemReferenceId?: string;
    intendedChangeType: string;
    payload?: Record<string, unknown>;
  }
): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data, error } = await supabase
    .schema("finance")
    .from("operation_change_package_items")
    .insert({
      tenant_id: tenantId,
      package_id: packageId,
      item_order: input.itemOrder,
      item_domain: input.itemDomain,
      item_reference_id: input.itemReferenceId ?? null,
      intended_change_type: input.intendedChangeType,
      payload: input.payload ?? {},
      validation_status: "pending",
    })
    .select("id")
    .single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function removeOperationChangePackageItem(itemId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase
    .schema("finance")
    .from("operation_change_package_items")
    .delete()
    .eq("id", itemId)
    .eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function approveOperationChangePackage(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase
    .schema("finance")
    .from("operation_change_packages")
    .update({ status: "approved", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  await emitChangeEvent(supabase, tenantId, id, "approved", {}, "internal", "system");
  return { success: true };
}

export async function scheduleOperationChangePackage(
  id: string,
  activationWindow: { start?: string; end?: string }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase
    .schema("finance")
    .from("operation_change_packages")
    .update({
      status: "scheduled",
      activation_window: activationWindow,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  await emitChangeEvent(supabase, tenantId, id, "scheduled", activationWindow, "internal", "system");
  return { success: true };
}

export async function activateOperationChangePackage(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };

  const { data: pkgRow } = await supabase
    .schema("finance")
    .from("operation_change_packages")
    .select("*")
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .single();
  if (!pkgRow) return { success: false, error: "PACKAGE_NOT_FOUND" };

  const { data: items } = await supabase
    .schema("finance")
    .from("operation_change_package_items")
    .select("*")
    .eq("package_id", id)
    .eq("tenant_id", tenantId);

  const pkg: OperationChangePackage = {
    id: pkgRow.id,
    tenantId: pkgRow.tenant_id,
    packageCode: pkgRow.package_code,
    title: pkgRow.title,
    status: pkgRow.status,
    releaseNotes: (pkgRow.release_notes as Record<string, unknown>) ?? {},
    activationWindow: (pkgRow.activation_window as Record<string, unknown>) ?? {},
    rollbackReference: (pkgRow.rollback_reference as Record<string, unknown>) ?? {},
    createdBy: pkgRow.created_by,
    createdAt: pkgRow.created_at,
    updatedAt: pkgRow.updated_at,
  };

  const itemsList = (items ?? []).map((i) => ({
    id: i.id,
    tenantId: i.tenant_id,
    packageId: i.package_id,
    itemOrder: i.item_order,
    itemDomain: i.item_domain,
    itemReferenceId: i.item_reference_id,
    intendedChangeType: i.intended_change_type,
    payload: (i.payload as Record<string, unknown>) ?? {},
    validationStatus: i.validation_status,
    createdAt: i.created_at,
  })) as OperationChangePackageItem[];

  const validation = validateOperationChangePackage(pkg, itemsList);
  const readiness = computeRolloutReadiness(pkg, itemsList, validation);
  if (!canActivateChangePackage(pkg, readiness)) {
    return { success: false, error: readiness.blockers[0] ?? "NOT_READY" };
  }

  const { error } = await supabase
    .schema("finance")
    .from("operation_change_packages")
    .update({ status: "active", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  await emitChangeEvent(supabase, tenantId, id, "activated", {}, "internal", "system");
  return { success: true };
}

export async function markOperationChangePackageRolledBack(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase
    .schema("finance")
    .from("operation_change_packages")
    .update({ status: "rolled_back", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  await emitChangeEvent(supabase, tenantId, id, "rolled_back", {}, "internal", "system");
  return { success: true };
}

export async function loadOperationChangePackageSummary() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { packages: [], summary: null, releaseCards: [], itemsByPackage: {}, rollbackRefs: [] };

  const { data: packagesData } = await supabase
    .schema("finance")
    .from("operation_change_packages")
    .select("*")
    .eq("tenant_id", tenantId)
    .neq("status", "archived");

  const packages = (packagesData ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    packageCode: r.package_code,
    title: r.title,
    status: r.status,
    releaseNotes: (r.release_notes as Record<string, unknown>) ?? {},
    activationWindow: (r.activation_window as Record<string, unknown>) ?? {},
    rollbackReference: (r.rollback_reference as Record<string, unknown>) ?? {},
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  })) as OperationChangePackage[];

  const releaseCards = [];
  const itemsByPackage: Record<string, OperationChangePackageItem[]> = {};

  for (const pkg of packages) {
    const { data: items } = await supabase
      .schema("finance")
      .from("operation_change_package_items")
      .select("*")
      .eq("package_id", pkg.id)
      .eq("tenant_id", tenantId);

    const itemsList = (items ?? []).map((i) => ({
      id: i.id,
      tenantId: i.tenant_id,
      packageId: i.package_id,
      itemOrder: i.item_order,
      itemDomain: i.item_domain,
      itemReferenceId: i.item_reference_id,
      intendedChangeType: i.intended_change_type,
      payload: (i.payload as Record<string, unknown>) ?? {},
      validationStatus: i.validation_status,
      createdAt: i.created_at,
    })) as OperationChangePackageItem[];

    itemsByPackage[pkg.id] = itemsList;

    const summary = summarizeOperationChangePackage(itemsList, {});
    const validation = validateOperationChangePackage(pkg, itemsList);
    const readiness = computeRolloutReadiness(pkg, itemsList, validation);
    releaseCards.push(mapToReleaseCard(pkg, summary, readiness));
  }

  const summary = mapToAdminSummaryPanel(packages, releaseCards);
  const rollbackRefs = packages
    .filter((p) => p.status === "rolled_back")
    .map((p) => summarizeRollbackReferences(p));
  return {
    packages,
    summary,
    releaseCards,
    itemsByPackage,
    rollbackRefs,
    selected: packages[0] ?? null,
  };
}

export async function loadOperationChangeReleaseHistory(packageId?: string, limit = 20) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { events: [], timeline: { events: [] } };

  let q = supabase
    .schema("finance")
    .from("operation_change_events")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (packageId) q = q.eq("package_id", packageId);
  const { data } = await q;

  const events = (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    packageId: r.package_id,
    eventType: r.event_type,
    payload: (r.payload as Record<string, unknown>) ?? {},
    actorType: r.actor_type,
    actorLabel: r.actor_label,
    createdAt: r.created_at,
  })) as OperationChangeEvent[];

  const timeline = mapToRolloutTimeline(
    events.map((e) => ({ eventType: e.eventType, actorLabel: e.actorLabel, createdAt: e.createdAt }))
  );

  return { events, timeline };
}
