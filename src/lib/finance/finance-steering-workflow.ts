import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  FinanceSteeringNotificationKind,
  FinanceSteeringNotificationPayloadV1,
} from "./finance-steering-notification-model";
import {
  parseFinanceSteeringNotificationPayload,
  type FinanceSteeringInAppNotificationRow,
} from "./finance-steering-notification-list";

export const FINANCE_STEERING_WORKFLOW_STATUSES = [
  "open",
  "acknowledged",
  "in_progress",
  "completed",
  "dismissed",
] as const;

export type FinanceSteeringWorkflowStatus = (typeof FINANCE_STEERING_WORKFLOW_STATUSES)[number];

export type FinanceSteeringWorkflowAuditAction =
  | "create"
  | "acknowledge"
  | "assign"
  | "reassign"
  | "unassign"
  | "complete"
  | "dismiss";

export type FinanceSteeringWorkflowDbRow = {
  id: string;
  tenant_id: string;
  user_id: string;
  rule_id: string;
  context_key: string;
  notification_context: "overview" | "steering";
  source_notification_id: string | null;
  status: FinanceSteeringWorkflowStatus;
  assignee_user_id: string | null;
  assigned_by_user_id: string | null;
  assigned_at: string | null;
  acknowledged_at: string | null;
  acknowledged_by_user_id: string | null;
  completed_at: string | null;
  completed_by_user_id: string | null;
  dismissed_at: string | null;
  dismissed_by_user_id: string | null;
  created_at: string;
  updated_at: string;
};

export function buildFinanceSteeringWorkflowKey(ruleId: string, contextKey: string): string {
  return `${ruleId}\u0000${contextKey}`;
}

export function financeSteeringWorkflowStatusIsTerminal(
  status: FinanceSteeringWorkflowStatus | null | undefined
): boolean {
  return status === "completed" || status === "dismissed";
}

export async function mapFinanceSteeringWorkflowItemsBySignalKeys(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  keys: readonly { ruleId: string; contextKey: string }[]
): Promise<Map<string, FinanceSteeringWorkflowDbRow>> {
  const out = new Map<string, FinanceSteeringWorkflowDbRow>();
  const uniqueRuleIds = [...new Set(keys.map((k) => k.ruleId))];
  if (uniqueRuleIds.length === 0) return out;

  const { data, error } = await supabase
    .from("finance_steering_workflow_items")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .in("rule_id", uniqueRuleIds);

  if (error || !data) return out;

  const keySet = new Set(keys.map((k) => buildFinanceSteeringWorkflowKey(k.ruleId, k.contextKey)));
  for (const raw of data) {
    const row = raw as FinanceSteeringWorkflowDbRow;
    const k = buildFinanceSteeringWorkflowKey(row.rule_id, row.context_key);
    if (keySet.has(k)) out.set(k, row);
  }
  return out;
}

async function insertWorkflowAudit(
  supabase: SupabaseClient,
  tenantId: string,
  workflowItemId: string,
  actorUserId: string,
  action: FinanceSteeringWorkflowAuditAction,
  detail: Record<string, unknown>
): Promise<void> {
  await supabase.from("finance_steering_workflow_audit").insert({
    tenant_id: tenantId,
    workflow_item_id: workflowItemId,
    actor_user_id: actorUserId,
    action,
    detail,
  });
}

/** Read-only status for A10 delivery guards (A11c): no second workflow truth. */
export async function financeSteeringFetchWorkflowStatusForOwnerSignal(
  supabase: SupabaseClient,
  tenantId: string,
  ownerUserId: string,
  ruleId: string,
  contextKey: string
): Promise<FinanceSteeringWorkflowStatus | null> {
  const { data } = await supabase
    .from("finance_steering_workflow_items")
    .select("status")
    .eq("tenant_id", tenantId)
    .eq("user_id", ownerUserId)
    .eq("rule_id", ruleId)
    .eq("context_key", contextKey)
    .maybeSingle();
  const status = (data as { status: FinanceSteeringWorkflowStatus } | null)?.status;
  return status ?? null;
}

async function fetchWorkflowRow(
  supabase: SupabaseClient,
  tenantId: string,
  ownerUserId: string,
  ruleId: string,
  contextKey: string
): Promise<FinanceSteeringWorkflowDbRow | null> {
  const { data } = await supabase
    .from("finance_steering_workflow_items")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("user_id", ownerUserId)
    .eq("rule_id", ruleId)
    .eq("context_key", contextKey)
    .maybeSingle();
  return (data as FinanceSteeringWorkflowDbRow | null) ?? null;
}

async function userHasAnyRoleInTenant(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string
): Promise<boolean> {
  const { count, error } = await supabase
    .from("user_roles")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("user_id", userId);
  if (error) return false;
  return (count ?? 0) > 0;
}

async function profileTenantId(
  supabase: SupabaseClient,
  userId: string
): Promise<string | null> {
  const { data } = await supabase.from("profiles").select("tenant_id").eq("id", userId).maybeSingle();
  const tid = (data as { tenant_id: string | null } | null)?.tenant_id;
  return tid ?? null;
}

export type FinanceSteeringWorkflowActionResult = { ok: true } | { ok: false; error: string };

/** A12b — pure rule: who may set `assigneeUserId` on a workflow item (mirrors DB-facing assign action). */
export function financeSteeringWorkflowCanDelegateAssignment(args: {
  assigneeUserId: string;
  actorUserId: string;
  ownerUserId: string;
  actorHasFinanceManage: boolean;
  actorHasFinanceWrite: boolean;
  existingAssigneeUserId: string | null;
}): boolean {
  const assigneeCanReassignOthers =
    args.existingAssigneeUserId !== null &&
    args.actorUserId === args.existingAssigneeUserId &&
    args.actorHasFinanceWrite;
  return (
    args.assigneeUserId === args.actorUserId ||
    args.actorUserId === args.ownerUserId ||
    args.actorHasFinanceManage ||
    assigneeCanReassignOthers
  );
}

export async function markFinanceSteeringWorkflowDismissedForSignal(
  supabase: SupabaseClient,
  params: {
    tenantId: string;
    ownerUserId: string;
    payload: FinanceSteeringNotificationPayloadV1;
    sourceNotificationId: string;
    dismissedByUserId: string;
  }
): Promise<FinanceSteeringWorkflowActionResult> {
  const now = new Date().toISOString();
  const existing = await fetchWorkflowRow(
    supabase,
    params.tenantId,
    params.ownerUserId,
    params.payload.ruleId,
    params.payload.contextKey
  );

  if (existing) {
    if (existing.status === "dismissed") {
      return { ok: true };
    }
    const { error } = await supabase
      .from("finance_steering_workflow_items")
      .update({
        status: "dismissed",
        dismissed_at: now,
        dismissed_by_user_id: params.dismissedByUserId,
        source_notification_id: params.sourceNotificationId,
        assignee_user_id: null,
        assigned_by_user_id: null,
        assigned_at: null,
      })
      .eq("id", existing.id)
      .eq("tenant_id", params.tenantId);
    if (error) return { ok: false, error: error.message };
    await insertWorkflowAudit(supabase, params.tenantId, existing.id, params.dismissedByUserId, "dismiss", {});
    return { ok: true };
  }

  const { data, error } = await supabase
    .from("finance_steering_workflow_items")
    .insert({
      tenant_id: params.tenantId,
      user_id: params.ownerUserId,
      rule_id: params.payload.ruleId,
      context_key: params.payload.contextKey,
      notification_context: params.payload.context,
      source_notification_id: params.sourceNotificationId,
      status: "dismissed",
      dismissed_at: now,
      dismissed_by_user_id: params.dismissedByUserId,
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  const id = (data as { id: string }).id;
  await insertWorkflowAudit(supabase, params.tenantId, id, params.dismissedByUserId, "dismiss", {
    created: true,
  });
  return { ok: true };
}

export async function applyFinanceSteeringWorkflowAcknowledge(
  supabase: SupabaseClient,
  params: {
    tenantId: string;
    ownerUserId: string;
    actorUserId: string;
    payload: FinanceSteeringNotificationPayloadV1;
    sourceNotificationId: string;
  }
): Promise<FinanceSteeringWorkflowActionResult> {
  if (params.actorUserId !== params.ownerUserId) return { ok: false, error: "forbidden" };

  const existing = await fetchWorkflowRow(
    supabase,
    params.tenantId,
    params.ownerUserId,
    params.payload.ruleId,
    params.payload.contextKey
  );

  if (existing && financeSteeringWorkflowStatusIsTerminal(existing.status)) {
    return { ok: false, error: "terminal" };
  }

  const now = new Date().toISOString();

  if (!existing) {
    const { data, error } = await supabase
      .from("finance_steering_workflow_items")
      .insert({
        tenant_id: params.tenantId,
        user_id: params.ownerUserId,
        rule_id: params.payload.ruleId,
        context_key: params.payload.contextKey,
        notification_context: params.payload.context,
        source_notification_id: params.sourceNotificationId,
        status: "acknowledged",
        acknowledged_at: now,
        acknowledged_by_user_id: params.actorUserId,
      })
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    const id = (data as { id: string }).id;
    await insertWorkflowAudit(supabase, params.tenantId, id, params.actorUserId, "create", {});
    await insertWorkflowAudit(supabase, params.tenantId, id, params.actorUserId, "acknowledge", {});
    return { ok: true };
  }

  if (existing.status === "acknowledged" || existing.status === "in_progress") {
    return { ok: true };
  }

  if (existing.status === "open") {
    const { error } = await supabase
      .from("finance_steering_workflow_items")
      .update({
        status: "acknowledged",
        acknowledged_at: now,
        acknowledged_by_user_id: params.actorUserId,
        source_notification_id: params.sourceNotificationId,
      })
      .eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
    await insertWorkflowAudit(supabase, params.tenantId, existing.id, params.actorUserId, "acknowledge", {});
    return { ok: true };
  }

  return { ok: false, error: "invalid_state" };
}

export async function applyFinanceSteeringWorkflowAssign(
  supabase: SupabaseClient,
  params: {
    tenantId: string;
    ownerUserId: string;
    actorUserId: string;
    payload: FinanceSteeringNotificationPayloadV1;
    sourceNotificationId: string;
    assigneeUserId: string;
    actorHasFinanceManage: boolean;
    actorHasFinanceWrite: boolean;
  }
): Promise<FinanceSteeringWorkflowActionResult> {
  const { assigneeUserId, actorUserId, actorHasFinanceManage, ownerUserId, actorHasFinanceWrite } = params;

  const assigneeTenant = await profileTenantId(supabase, assigneeUserId);
  if (assigneeTenant !== params.tenantId) return { ok: false, error: "invalid_assignee" };
  const hasRole = await userHasAnyRoleInTenant(supabase, params.tenantId, assigneeUserId);
  if (!hasRole) return { ok: false, error: "invalid_assignee" };

  const existing = await fetchWorkflowRow(
    supabase,
    params.tenantId,
    ownerUserId,
    params.payload.ruleId,
    params.payload.contextKey
  );

  if (existing && financeSteeringWorkflowStatusIsTerminal(existing.status)) {
    return { ok: false, error: "terminal" };
  }

  if (!existing && actorUserId !== ownerUserId) {
    return { ok: false, error: "forbidden" };
  }

  const assigneeCanReassignOthers =
    existing !== null &&
    existing.assignee_user_id !== null &&
    actorUserId === existing.assignee_user_id &&
    actorHasFinanceWrite;

  const canDelegateAssignee = financeSteeringWorkflowCanDelegateAssignment({
    assigneeUserId,
    actorUserId,
    ownerUserId,
    actorHasFinanceManage,
    actorHasFinanceWrite,
    existingAssigneeUserId: existing?.assignee_user_id ?? null,
  });

  if (!canDelegateAssignee) {
    return { ok: false, error: "forbidden" };
  }

  if (
    existing &&
    existing.status === "in_progress" &&
    existing.assignee_user_id === assigneeUserId
  ) {
    return { ok: true };
  }

  const now = new Date().toISOString();
  const prevAssignee = existing?.assignee_user_id ?? null;

  if (!existing) {
    const { data, error } = await supabase
      .from("finance_steering_workflow_items")
      .insert({
        tenant_id: params.tenantId,
        user_id: ownerUserId,
        rule_id: params.payload.ruleId,
        context_key: params.payload.contextKey,
        notification_context: params.payload.context,
        source_notification_id: params.sourceNotificationId,
        status: "in_progress",
        assignee_user_id: assigneeUserId,
        assigned_by_user_id: actorUserId,
        assigned_at: now,
        acknowledged_at: now,
        acknowledged_by_user_id: ownerUserId,
      })
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    const id = (data as { id: string }).id;
    await insertWorkflowAudit(supabase, params.tenantId, id, actorUserId, "create", {});
    const initialAudit: FinanceSteeringWorkflowAuditAction = "assign";
    await insertWorkflowAudit(supabase, params.tenantId, id, actorUserId, initialAudit, {
      assigneeUserId,
      previousAssigneeUserId: prevAssignee,
    });
    return { ok: true };
  }

  const { error } = await supabase
    .from("finance_steering_workflow_items")
    .update({
      status: "in_progress",
      assignee_user_id: assigneeUserId,
      assigned_by_user_id: actorUserId,
      assigned_at: now,
      source_notification_id: params.sourceNotificationId,
      acknowledged_at: existing.acknowledged_at ?? now,
      acknowledged_by_user_id: existing.acknowledged_by_user_id ?? ownerUserId,
    })
    .eq("id", existing.id);

  if (error) return { ok: false, error: error.message };
  const auditAction: FinanceSteeringWorkflowAuditAction =
    prevAssignee !== null && prevAssignee !== assigneeUserId ? "reassign" : "assign";
  await insertWorkflowAudit(supabase, params.tenantId, existing.id, actorUserId, auditAction, {
    assigneeUserId,
    previousAssigneeUserId: prevAssignee,
    ownerUserId,
    ...(assigneeCanReassignOthers ? { routedBy: "current_assignee_finance_write" as const } : {}),
  });
  return { ok: true };
}

export async function applyFinanceSteeringWorkflowUnassign(
  supabase: SupabaseClient,
  params: {
    tenantId: string;
    ownerUserId: string;
    actorUserId: string;
    payload: FinanceSteeringNotificationPayloadV1;
    actorHasFinanceManage: boolean;
  }
): Promise<FinanceSteeringWorkflowActionResult> {
  const existing = await fetchWorkflowRow(
    supabase,
    params.tenantId,
    params.ownerUserId,
    params.payload.ruleId,
    params.payload.contextKey
  );

  if (!existing) return { ok: false, error: "not_found" };
  if (financeSteeringWorkflowStatusIsTerminal(existing.status)) return { ok: false, error: "terminal" };
  if (existing.status !== "in_progress" || !existing.assignee_user_id) {
    return { ok: false, error: "not_in_progress" };
  }

  const actor = params.actorUserId;
  const canAct =
    params.actorHasFinanceManage ||
    actor === params.ownerUserId ||
    actor === existing.assignee_user_id ||
    actor === existing.assigned_by_user_id;

  if (!canAct) return { ok: false, error: "forbidden" };

  const prev = existing.assignee_user_id;
  const { error } = await supabase
    .from("finance_steering_workflow_items")
    .update({
      status: "acknowledged",
      assignee_user_id: null,
      assigned_by_user_id: null,
      assigned_at: null,
    })
    .eq("id", existing.id);

  if (error) return { ok: false, error: error.message };
  await insertWorkflowAudit(supabase, params.tenantId, existing.id, actor, "unassign", {
    previousAssigneeUserId: prev,
  });
  return { ok: true };
}

export async function applyFinanceSteeringWorkflowComplete(
  supabase: SupabaseClient,
  params: {
    tenantId: string;
    ownerUserId: string;
    actorUserId: string;
    payload: FinanceSteeringNotificationPayloadV1;
    actorHasFinanceManage: boolean;
  }
): Promise<FinanceSteeringWorkflowActionResult> {
  const existing = await fetchWorkflowRow(
    supabase,
    params.tenantId,
    params.ownerUserId,
    params.payload.ruleId,
    params.payload.contextKey
  );

  if (!existing) return { ok: false, error: "not_found" };
  if (financeSteeringWorkflowStatusIsTerminal(existing.status)) return { ok: false, error: "terminal" };

  const actor = params.actorUserId;
  const assignee = existing.assignee_user_id;
  const canComplete =
    params.actorHasFinanceManage ||
    actor === assignee ||
    (assignee === null && actor === params.ownerUserId);

  if (!canComplete) return { ok: false, error: "forbidden" };

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("finance_steering_workflow_items")
    .update({
      status: "completed",
      completed_at: now,
      completed_by_user_id: actor,
    })
    .eq("id", existing.id);

  if (error) return { ok: false, error: error.message };
  await insertWorkflowAudit(supabase, params.tenantId, existing.id, actor, "complete", {});
  return { ok: true };
}

/** Server-built props for `FinanceSteeringAttentionStrip` (A11b workflow overlay). */
export type FinanceSteeringAttentionStripPayloadItem = {
  id: string;
  title: string;
  link: string | null;
  createdAt: string;
  ruleId: string;
  contextKey: string;
  notificationContext: "overview" | "steering";
  notificationKind: FinanceSteeringNotificationKind | null;
  workflowItemId: string | null;
  workflowStatus: FinanceSteeringWorkflowStatus | null;
  assigneeUserId: string | null;
  assigneeDisplayName: string | null;
};

export async function buildFinanceSteeringAttentionStripPayload(
  supabase: SupabaseClient,
  tenantId: string,
  ownerUserId: string,
  notifRows: FinanceSteeringInAppNotificationRow[],
  fallbackNotificationContext: "overview" | "steering"
): Promise<FinanceSteeringAttentionStripPayloadItem[]> {
  const keys: { ruleId: string; contextKey: string }[] = [];
  for (const r of notifRows) {
    const p = parseFinanceSteeringNotificationPayload(r.payload);
    if (p) keys.push({ ruleId: p.ruleId, contextKey: p.contextKey });
  }
  const wfMap = await mapFinanceSteeringWorkflowItemsBySignalKeys(supabase, tenantId, ownerUserId, keys);

  const assigneeIds = new Set<string>();
  for (const r of notifRows) {
    const p = parseFinanceSteeringNotificationPayload(r.payload);
    if (!p) continue;
    const w = wfMap.get(buildFinanceSteeringWorkflowKey(p.ruleId, p.contextKey));
    if (w?.assignee_user_id) assigneeIds.add(w.assignee_user_id);
  }

  const displayByUser = new Map<string, string>();
  if (assigneeIds.size > 0) {
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", [...assigneeIds]);
    for (const pr of profs ?? []) {
      const row = pr as { id: string; display_name: string | null };
      displayByUser.set(row.id, row.display_name?.trim() ? row.display_name.trim() : row.id.slice(0, 8));
    }
  }

  return notifRows.map((r) => {
    const p = parseFinanceSteeringNotificationPayload(r.payload);
    const ruleId = p?.ruleId ?? "—";
    const contextKey = p?.contextKey ?? "";
    const notificationContext = p?.context ?? fallbackNotificationContext;
    const w = p ? wfMap.get(buildFinanceSteeringWorkflowKey(p.ruleId, p.contextKey)) : undefined;
    const aid = w?.assignee_user_id ?? null;
    const parsed = p ? parseFinanceSteeringNotificationPayload(r.payload) : null;
    return {
      id: r.id,
      title: r.title,
      link: r.link,
      createdAt: r.created_at,
      ruleId,
      contextKey,
      notificationContext,
      notificationKind: parsed?.kind ?? null,
      workflowItemId: w?.id ?? null,
      workflowStatus: w?.status ?? null,
      assigneeUserId: aid,
      assigneeDisplayName: aid ? (displayByUser.get(aid) ?? null) : null,
    };
  });
}
