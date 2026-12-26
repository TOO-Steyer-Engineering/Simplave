"use server";

import { revalidatePath } from "next/cache";
import { createServiceRoleClient } from "@/lib/database/server";
import { getRequestAccessContext } from "@/lib/server/request-context";
import {
  createNodeRedFlow,
  deleteNodeRedFlow,
  getNodeRedFlow,
  NodeRedAdminError,
  requireAutomationsAdmin,
  updateNodeRedFlow,
} from "@/lib/automations/nodered.server";
import {
  compileEasyWorkflow,
  computeFlowStructureHash,
  validateEasyDefinition,
  type EasyWorkflowDefinition,
} from "@/lib/automations/easy-flow-compiler";

const AUTOMATIONS_PATH = "/settings/integrations/automations";

export type EasyWorkflowListItem = {
  id: string;
  name: string;
  description: string | null;
  definition: EasyWorkflowDefinition;
  noderedFlowId: string | null;
  mode: "easy" | "advanced";
  enabled: boolean;
  updatedAt: string;
  lastRun: {
    status: string;
    startedAt: string;
    finishedAt: string | null;
    errorMessage: string | null;
  } | null;
};

export type WorkflowRunListItem = {
  id: string;
  workflowId: string;
  workflowName: string | null;
  triggerEvent: string | null;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
  errorMessage: string | null;
  retryOf: string | null;
  canRetry: boolean;
};

type ActionResult = { ok: true } | { ok: false; error: string };

type StoredDefinition = EasyWorkflowDefinition & { _compiledHash?: string };

async function auditEasyChange(action: string, workflowId: string | null, details?: unknown) {
  try {
    const ctx = await getRequestAccessContext();
    const supabase = await createServiceRoleClient();
    await supabase.schema("automation").from("workflow_audit").insert({
      action,
      workflow_id: workflowId,
      actor_email: ctx?.user?.email ?? null,
      actor_user_id: ctx?.user?.id ?? null,
      details: details ?? null,
    });
  } catch {
    // Audit ist best effort.
  }
}

export async function listAutomationTenantsAction(): Promise<
  { ok: true; tenants: { id: string; name: string }[] } | { ok: false; error: string }
> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return { ok: false, error: "forbidden" };
  const supabase = await createServiceRoleClient();
  const { data, error } = await supabase.from("tenants").select("id, name").order("name");
  if (error) return { ok: false, error: error.message };
  return {
    ok: true,
    tenants: (data ?? []).map((t) => ({ id: t.id as string, name: (t.name as string) ?? "" })),
  };
}

export async function listEasyWorkflowsAction(): Promise<
  { ok: true; workflows: EasyWorkflowListItem[] } | { ok: false; error: string }
> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return { ok: false, error: "forbidden" };

  const supabase = await createServiceRoleClient();
  const { data, error } = await supabase
    .schema("automation")
    .from("easy_workflows")
    .select("id, name, description, definition, nodered_flow_id, mode, enabled, updated_at")
    .order("updated_at", { ascending: false });
  if (error) return { ok: false, error: error.message };

  const rows = data ?? [];
  const workflowIds = rows.map((r) => r.nodered_flow_id).filter(Boolean) as string[];

  // Letzten Lauf je Workflow ermitteln (eine Abfrage, clientseitig gruppiert).
  const lastRunByWorkflow = new Map<string, EasyWorkflowListItem["lastRun"]>();
  if (workflowIds.length > 0) {
    const { data: runs } = await supabase
      .schema("automation")
      .from("workflow_runs")
      .select("workflow_id, status, started_at, finished_at, error_message")
      .in("workflow_id", workflowIds)
      .order("started_at", { ascending: false })
      .limit(500);
    for (const run of runs ?? []) {
      if (!lastRunByWorkflow.has(run.workflow_id)) {
        lastRunByWorkflow.set(run.workflow_id, {
          status: run.status,
          startedAt: run.started_at,
          finishedAt: run.finished_at,
          errorMessage: run.error_message,
        });
      }
    }
  }

  const workflows: EasyWorkflowListItem[] = [];
  for (const row of rows) {
    const definition = (row.definition ?? {}) as StoredDefinition;
    let mode = (row.mode as "easy" | "advanced") ?? "easy";

    // Advanced-Erkennung: weicht der Flow in Node-RED strukturell vom
    // kompilierten Stand ab, wurde er im Expertenmodus verändert.
    if (row.nodered_flow_id && definition._compiledHash && mode === "easy") {
      try {
        const flow = await getNodeRedFlow(row.nodered_flow_id);
        if (flow && computeFlowStructureHash(flow.nodes ?? []) !== definition._compiledHash) {
          mode = "advanced";
          await supabase
            .schema("automation")
            .from("easy_workflows")
            .update({ mode: "advanced" })
            .eq("id", row.id);
        }
      } catch {
        // Node-RED nicht erreichbar -> Modus unverändert anzeigen.
      }
    }

    workflows.push({
      id: row.id,
      name: row.name,
      description: row.description,
      definition,
      noderedFlowId: row.nodered_flow_id,
      mode,
      enabled: row.enabled,
      updatedAt: row.updated_at,
      lastRun: row.nodered_flow_id
        ? (lastRunByWorkflow.get(row.nodered_flow_id) ?? null)
        : null,
    });
  }

  return { ok: true, workflows };
}

export async function saveEasyWorkflowAction(input: {
  id?: string | null;
  name: string;
  description?: string;
  definition: EasyWorkflowDefinition;
  enabled: boolean;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return { ok: false, error: "forbidden" };

  const name = input.name?.trim();
  if (!name) return { ok: false, error: "name_required" };
  const validationError = validateEasyDefinition(input.definition);
  if (validationError) return { ok: false, error: validationError };

  const supabase = await createServiceRoleClient();
  const ctx = await getRequestAccessContext();

  let existingFlowId: string | null = null;
  if (input.id) {
    const { data: existing } = await supabase
      .schema("automation")
      .from("easy_workflows")
      .select("nodered_flow_id")
      .eq("id", input.id)
      .maybeSingle();
    existingFlowId = existing?.nodered_flow_id ?? null;
  }

  // Kompilieren und in Node-RED deployen.
  const flow = compileEasyWorkflow({
    name,
    definition: input.definition,
    disabled: !input.enabled,
  });

  let flowId: string;
  try {
    if (existingFlowId) {
      await updateNodeRedFlow(existingFlowId, flow);
      flowId = existingFlowId;
    } else {
      flowId = await createNodeRedFlow(flow);
    }
  } catch (err) {
    const message =
      err instanceof NodeRedAdminError && err.status === 503
        ? "nodered_not_running"
        : err instanceof Error
          ? err.message
          : String(err);
    return { ok: false, error: message };
  }

  // Hash über den Flow, wie Node-RED ihn zurückliefert (stabil gegenüber
  // Default-Properties), für die spätere Advanced-Erkennung.
  let compiledHash = "";
  try {
    const deployed = await getNodeRedFlow(flowId);
    compiledHash = deployed ? computeFlowStructureHash(deployed.nodes ?? []) : "";
  } catch {
    compiledHash = "";
  }

  const definitionWithHash: StoredDefinition = { ...input.definition, _compiledHash: compiledHash };

  const upsertRow = {
    name,
    description: input.description?.trim() || null,
    definition: definitionWithHash,
    nodered_flow_id: flowId,
    mode: "easy" as const,
    enabled: input.enabled,
    created_by_email: ctx?.user?.email ?? null,
  };

  let workflowRowId: string;
  if (input.id) {
    const { error } = await supabase
      .schema("automation")
      .from("easy_workflows")
      .update(upsertRow)
      .eq("id", input.id);
    if (error) return { ok: false, error: error.message };
    workflowRowId = input.id;
  } else {
    const { data, error } = await supabase
      .schema("automation")
      .from("easy_workflows")
      .insert(upsertRow)
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    workflowRowId = data.id;
  }

  await auditEasyChange("easy_save", flowId, { name, enabled: input.enabled });
  revalidatePath(AUTOMATIONS_PATH, "layout");
  return { ok: true, id: workflowRowId };
}

export async function setEasyWorkflowEnabledAction(
  id: string,
  enabled: boolean,
): Promise<ActionResult> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return { ok: false, error: "forbidden" };

  const supabase = await createServiceRoleClient();
  const { data: row, error } = await supabase
    .schema("automation")
    .from("easy_workflows")
    .select("nodered_flow_id")
    .eq("id", id)
    .maybeSingle();
  if (error || !row) return { ok: false, error: error?.message ?? "not_found" };

  if (row.nodered_flow_id) {
    try {
      const flow = await getNodeRedFlow(row.nodered_flow_id);
      if (flow) {
        await updateNodeRedFlow(row.nodered_flow_id, { ...flow, disabled: !enabled });
      }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  const { error: updateError } = await supabase
    .schema("automation")
    .from("easy_workflows")
    .update({ enabled })
    .eq("id", id);
  if (updateError) return { ok: false, error: updateError.message };

  await auditEasyChange(enabled ? "easy_enable" : "easy_disable", row.nodered_flow_id);
  revalidatePath(AUTOMATIONS_PATH, "layout");
  return { ok: true };
}

export async function deleteEasyWorkflowAction(id: string): Promise<ActionResult> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return { ok: false, error: "forbidden" };

  const supabase = await createServiceRoleClient();
  const { data: row } = await supabase
    .schema("automation")
    .from("easy_workflows")
    .select("nodered_flow_id, name")
    .eq("id", id)
    .maybeSingle();

  if (row?.nodered_flow_id) {
    try {
      await deleteNodeRedFlow(row.nodered_flow_id);
    } catch {
      // Flow evtl. bereits entfernt — Datensatz trotzdem löschen.
    }
  }

  const { error } = await supabase.schema("automation").from("easy_workflows").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };

  await auditEasyChange("easy_delete", row?.nodered_flow_id ?? null, { name: row?.name });
  revalidatePath(AUTOMATIONS_PATH, "layout");
  return { ok: true };
}

const RETRYABLE_EVENTS = new Set([
  "orderCreated",
  "invoicePaid",
  "stockLow",
  "crmLeadCreated",
  "ticketClosed",
  "machineReady",
  "productionStarted",
]);

export async function listWorkflowRunsAction(): Promise<
  { ok: true; runs: WorkflowRunListItem[] } | { ok: false; error: string }
> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return { ok: false, error: "forbidden" };

  const supabase = await createServiceRoleClient();
  const { data, error } = await supabase
    .schema("automation")
    .from("workflow_runs")
    .select(
      "id, workflow_id, workflow_name, trigger_event, status, started_at, finished_at, error_message, retry_of",
    )
    .order("started_at", { ascending: false })
    .limit(100);
  if (error) return { ok: false, error: error.message };

  const runs: WorkflowRunListItem[] = (data ?? []).map((run) => ({
    id: run.id,
    workflowId: run.workflow_id,
    workflowName: run.workflow_name,
    triggerEvent: run.trigger_event,
    status: run.status,
    startedAt: run.started_at,
    finishedAt: run.finished_at,
    durationMs:
      run.finished_at && run.started_at
        ? new Date(run.finished_at).getTime() - new Date(run.started_at).getTime()
        : null,
    errorMessage: run.error_message,
    retryOf: run.retry_of,
    canRetry: Boolean(run.trigger_event && RETRYABLE_EVENTS.has(run.trigger_event)),
  }));

  return { ok: true, runs };
}

/**
 * Retry: speist den gespeicherten Trigger-Payload erneut in die Event-Outbox
 * ein — der Trigger-Node des Workflows nimmt ihn beim nächsten Poll auf.
 */
export async function retryWorkflowRunAction(runId: string): Promise<ActionResult> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return { ok: false, error: "forbidden" };

  const supabase = await createServiceRoleClient();
  const { data: run, error } = await supabase
    .schema("automation")
    .from("workflow_runs")
    .select("id, workflow_id, trigger_event, tenant_id, payload")
    .eq("id", runId)
    .maybeSingle();
  if (error || !run) return { ok: false, error: error?.message ?? "not_found" };
  if (!run.trigger_event || !RETRYABLE_EVENTS.has(run.trigger_event)) {
    return { ok: false, error: "not_retryable" };
  }

  const { error: insertError } = await supabase.schema("automation").from("events").insert({
    tenant_id: run.tenant_id,
    event_type: run.trigger_event,
    entity_id: null,
    payload: run.payload ?? {},
    retry_of_run_id: run.id,
  });
  if (insertError) return { ok: false, error: insertError.message };

  await auditEasyChange("run_retry", run.workflow_id, { runId });
  revalidatePath(AUTOMATIONS_PATH, "layout");
  return { ok: true };
}
