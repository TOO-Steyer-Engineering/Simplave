import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  computeMissingFields,
  computeProgress,
  detectDocumentIntent,
  getFieldQuestion,
  isCancelIntent,
  isConfirmIntent,
  mergeSlots,
  normalizeLineItems,
  parseRelativeDate,
  type MissingField,
} from "./document-task-schemas";
import type {
  AiTaskRow,
  DocumentTaskSlots,
  DocumentTaskStatus,
  DocumentTaskType,
  ResolvedEntities,
  TaskTurnResult,
} from "./document-task-types";
import {
  CHAIN_NEXT_TASK,
  DOCUMENT_TASK_TYPE_LABELS,
} from "./document-task-types";
import {
  findActiveAiTaskForSession,
  getAiTaskById,
  inheritSlotsFromParentTask,
  insertAiTask,
  loadOfferItemsIntoSlots,
  updateAiTask,
} from "./ai-tasks-service";
import { confirmDocumentTask } from "./document-task-confirm.server";
import {
  buildDocumentPreview,
  documentEntityHref,
  documentEntityType,
  formatPreviewSummary,
} from "./document-task-preview";
import {
  resolveCustomerById,
  resolveCustomerByName,
  resolveFinanceCustomerByName,
  resolveInvoiceByNumber,
  resolveOfferByNumber,
  resolveProjectByName,
} from "./resolvers/entity-resolvers";
import { generateLocalCompletion, LocalLlmError } from "./local-llm-client";
import {
  buildExtractionPrompt,
  DOCUMENT_TASK_EXTRACTION_SYSTEM,
  extractSlotsHeuristic,
  groundExtractedSlots,
  extractDocumentCustomerName,
  sanitizeDocumentCustomerSlot,
  parseJsonFromLlm,
} from "./prompts/document-task";

async function resolveDocumentTaskCustomer(
  supabase: SupabaseClient,
  tenantId: string,
  customerName: string,
) {
  const financeRes = await resolveCustomerByName(supabase, tenantId, customerName);
  if (financeRes.status === "resolved" || financeRes.status === "ambiguous") {
    return financeRes;
  }
  const legacyRes = await resolveFinanceCustomerByName(supabase, tenantId, customerName);
  if (legacyRes.status === "resolved") {
    return resolveCustomerByName(supabase, tenantId, legacyRes.label);
  }
  if (legacyRes.status === "ambiguous") return legacyRes;
  return financeRes;
}

export type ProcessTaskTurnInput = {
  supabase: SupabaseClient;
  tenantId: string;
  userId: string;
  taskId: string;
  message: string;
};

export type StartOrRouteTaskInput = {
  supabase: SupabaseClient;
  tenantId: string;
  userId: string;
  chatSessionId: string;
  message: string;
  taskType?: DocumentTaskType;
  parentTaskId?: string;
  seedEntities?: ResolvedEntities;
};

type PendingPick = {
  field: MissingField;
  options: { id: string; label: string }[];
};

function readPendingPick(slots: DocumentTaskSlots): PendingPick | null {
  const raw = slots._pending_pick;
  if (!raw?.field || !raw.options?.length) return null;
  return { field: raw.field as MissingField, options: raw.options };
}

function withPendingPick(slots: DocumentTaskSlots, pick: PendingPick | null): DocumentTaskSlots {
  const next = { ...slots };
  if (pick) {
    next._pending_pick = { field: pick.field, options: pick.options };
  } else {
    delete next._pending_pick;
  }
  return next;
}

export async function startOrRouteDocumentTask(
  input: StartOrRouteTaskInput
): Promise<TaskTurnResult> {
  const active = await findActiveAiTaskForSession(
    input.supabase,
    input.tenantId,
    input.chatSessionId
  );
  if (active) {
    return processDocumentTaskTurn({
      supabase: input.supabase,
      tenantId: input.tenantId,
      userId: input.userId,
      taskId: active.id,
      message: input.message,
    });
  }

  const detected = input.taskType ?? detectDocumentIntent(input.message);
  if (!detected) {
    return {
      taskId: "",
      status: "cancelled",
      taskType: "offer",
      assistantMessage: "",
      useChat: true,
    };
  }

  let slots: DocumentTaskSlots = {};
  let resolved: ResolvedEntities = {};

  if (input.parentTaskId) {
    const inherited = await inheritSlotsFromParentTask(input.supabase, input.parentTaskId);
    if (inherited) {
      slots = inherited.slots;
      resolved = inherited.resolved;
      if (resolved.offer_id && !slots.line_items?.length) {
        slots.line_items = await loadOfferItemsIntoSlots(input.supabase, resolved.offer_id);
      }
    }
  }

  if (input.seedEntities) {
    resolved = { ...resolved, ...input.seedEntities };
    if (input.seedEntities.customer_name && !slots.customer_name) {
      slots.customer_name = input.seedEntities.customer_name;
    }
    if (input.seedEntities.project_name && !slots.project_name) {
      slots.project_name = input.seedEntities.project_name;
    }
  }

  const inserted = await insertAiTask(input.supabase, {
    tenantId: input.tenantId,
    createdBy: input.userId,
    chatSessionId: input.chatSessionId,
    taskType: detected,
    slots,
    resolvedEntities: resolved,
    parentTaskId: input.parentTaskId ?? null,
  });
  if (!inserted.ok) {
    return {
      taskId: "",
      status: "failed",
      taskType: detected,
      assistantMessage: "Der Task konnte nicht gestartet werden.",
      taskPayload: { kind: "task_error", code: "insert_failed", message: inserted.error },
    };
  }

  return processDocumentTaskTurn({
    supabase: input.supabase,
    tenantId: input.tenantId,
    userId: input.userId,
    taskId: inserted.id,
    message: input.message,
  });
}

export async function processDocumentTaskTurn(
  input: ProcessTaskTurnInput
): Promise<TaskTurnResult> {
  const task = await getAiTaskById(input.supabase, input.taskId);
  if (!task) {
    return {
      taskId: input.taskId,
      status: "failed",
      taskType: "offer",
      assistantMessage: "Task nicht gefunden.",
      taskPayload: { kind: "task_error", code: "not_found", message: "Task nicht gefunden." },
    };
  }

  if (task.status === "completed" || task.status === "cancelled") {
    return buildCompletedResponse(task);
  }

  if (isCancelIntent(input.message)) {
    await updateAiTask(input.supabase, task.id, {
      status: "cancelled",
      slots: withPendingPick(task.slots ?? {}, null),
    });
    return {
      taskId: task.id,
      status: "cancelled",
      taskType: task.task_type,
      assistantMessage: "Alles klar — ich habe den Vorgang abgebrochen.",
    };
  }

  if (task.status === "confirming" && isConfirmIntent(input.message)) {
    return confirmTask(input.supabase, task);
  }

  const pick = readPendingPick(task.slots ?? {});
  if (pick) {
    const selected = pick.options.find(
      (o) =>
        o.id === input.message.trim() ||
        o.label.toLowerCase() === input.message.trim().toLowerCase()
    );
    if (selected) {
      const resolved = { ...task.resolved_entities };
      applyPick(resolved, pick.field, selected);
      await updateAiTask(input.supabase, task.id, {
        resolvedEntities: resolved,
        slots: withPendingPick(task.slots ?? {}, null),
        turnCount: task.turn_count + 1,
      });
      const refreshed = (await getAiTaskById(input.supabase, task.id))!;
      return continueAfterUpdate(input.supabase, input.tenantId, refreshed);
    }
  }

  let slots = task.slots ?? {};
  let resolved = task.resolved_entities ?? {};

  const awaiting = computeMissingFields(task.task_type, slots, resolved)[0];
  const extracted = await extractSlotsFromMessage(task.task_type, input.message, slots, awaiting);
  slots = mergeSlots(slots, extracted);

  if (slots.valid_until && !/^\d{4}-\d{2}-\d{2}$/.test(slots.valid_until)) {
    const parsed = parseRelativeDate(slots.valid_until);
    if (parsed) slots.valid_until = parsed;
  }
  if (slots.issue_date && !/^\d{4}-\d{2}-\d{2}$/.test(slots.issue_date)) {
    const parsed = parseRelativeDate(slots.issue_date);
    if (parsed) slots.issue_date = parsed;
  }
  if (slots.due_date && !/^\d{4}-\d{2}-\d{2}$/.test(slots.due_date)) {
    const parsed = parseRelativeDate(slots.due_date);
    if (parsed) slots.due_date = parsed;
  }

  if (task.task_type === "invoice" && !slots.issue_date) {
    slots.issue_date = new Date().toISOString().slice(0, 10);
  }
  if (task.task_type === "invoice" && !slots.due_date) {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    slots.due_date = d.toISOString().slice(0, 10);
  }

  resolved = await resolveEntities(input.supabase, input.tenantId, task.task_type, slots, resolved);

  await updateAiTask(input.supabase, task.id, {
    slots,
    resolvedEntities: resolved,
    turnCount: task.turn_count + 1,
  });

  const refreshed = (await getAiTaskById(input.supabase, task.id))!;
  return continueAfterUpdate(input.supabase, input.tenantId, refreshed);
}

async function continueAfterUpdate(
  supabase: SupabaseClient,
  tenantId: string,
  task: AiTaskRow
): Promise<TaskTurnResult> {
  const pickField = await checkPendingDisambiguation(supabase, tenantId, task);
  if (pickField) {
    const slotsWithPick = withPendingPick(task.slots ?? {}, pickField);
    await updateAiTask(supabase, task.id, { slots: slotsWithPick });
    return {
      taskId: task.id,
      status: "collecting",
      taskType: task.task_type,
      assistantMessage: getFieldQuestion(pickField.field),
      uiHints: { type: "pick_one", field: pickField.field, options: pickField.options },
      taskPayload: {
        kind: "task_question",
        field: pickField.field,
        options: pickField.options,
      },
      progress: buildProgress(task),
    };
  }

  const missing = computeMissingFields(task.task_type, task.slots ?? {}, task.resolved_entities ?? {});
  if (missing.length > 0) {
    const field = missing[0]!;
    const question = getFieldQuestion(field);
    return {
      taskId: task.id,
      status: "collecting",
      taskType: task.task_type,
      assistantMessage: question,
      progress: buildProgress(task),
    };
  }

  const preview = buildDocumentPreview({
    taskType: task.task_type,
    slots: task.slots ?? {},
    resolved: task.resolved_entities ?? {},
  });

  await updateAiTask(supabase, task.id, { status: "confirming" });

  const summary = formatPreviewSummary(preview);
  return {
    taskId: task.id,
    status: "confirming",
    taskType: task.task_type,
    assistantMessage: summary,
    uiHints: { type: "confirm", preview },
    taskPayload: { kind: "task_preview", document: preview },
    progress: buildProgress(task),
  };
}

async function confirmTask(
  supabase: SupabaseClient,
  task: AiTaskRow
): Promise<TaskTurnResult> {
  await updateAiTask(supabase, task.id, { status: "creating" });

  const result = await confirmDocumentTask(supabase, task);
  if (!result.ok) {
    await updateAiTask(supabase, task.id, {
      status: "failed",
      lastError: result.error,
    });
    return {
      taskId: task.id,
      status: "failed",
      taskType: task.task_type,
      assistantMessage: `Erstellung fehlgeschlagen: ${result.error}`,
      taskPayload: { kind: "task_error", code: result.error, message: result.error },
    };
  }

  await updateAiTask(supabase, task.id, {
    status: "completed",
    resultEntityType: documentEntityType(task.task_type),
    resultEntityId: result.entityId,
    lastError: null,
  });

  const typeLabel = DOCUMENT_TASK_TYPE_LABELS[task.task_type];
  const nextType = CHAIN_NEXT_TASK[task.task_type];
  const continuation =
    nextType != null
      ? {
          type: "continuation" as const,
          nextTaskType: nextType,
          parentTaskId: task.id,
          label: chainContinuationLabel(task.task_type, nextType),
        }
      : undefined;

  const message = `${typeLabel} wurde als Entwurf angelegt. [Dokument öffnen](${result.href})`;

  return {
    taskId: task.id,
    status: "completed",
    taskType: task.task_type,
    assistantMessage: message,
    uiHints: continuation,
    taskPayload: {
      kind: "task_completed",
      entityType: documentEntityType(task.task_type),
      entityId: result.entityId,
      href: result.href,
      documentNumber: result.documentNumber,
    },
  };
}

function chainContinuationLabel(from: DocumentTaskType, to: DocumentTaskType): string {
  const map: Record<string, string> = {
    "offer->order": "Auftrag aus diesem Angebot erstellen?",
    "order->invoice": "Rechnung aus diesem Auftrag erstellen?",
    "invoice->credit_note": "Gutschrift zu dieser Rechnung erstellen?",
  };
  return map[`${from}->${to}`] ?? `${DOCUMENT_TASK_TYPE_LABELS[to]} erstellen?`;
}

/** Kurze Antwort ohne Zahlen auf die Kundenfrage („Atinel“) braucht kein Modell. */
function isBareNameAnswer(message: string): boolean {
  const text = message.trim();
  return text.length > 0 && text.length <= 80 && !/\d/.test(text) && text.split(/\s+/).length <= 5;
}

async function extractSlotsFromMessage(
  taskType: DocumentTaskType,
  message: string,
  knownSlots: DocumentTaskSlots,
  awaiting?: MissingField,
): Promise<Partial<DocumentTaskSlots>> {
  if (awaiting === "customer" && isBareNameAnswer(message)) {
    const heuristic = extractSlotsHeuristic(message);
    return { ...heuristic, customer_name: heuristic.customer_name ?? message.trim().replace(/[.!?]+$/, "") };
  }
  try {
    const { text } = await generateLocalCompletion({
      system: DOCUMENT_TASK_EXTRACTION_SYSTEM,
      prompt: buildExtractionPrompt({ taskType, message, knownSlots }),
      temperature: 0,
      maxTokens: 400,
      responseFormat: "json",
    });
    const json = parseJsonFromLlm(text);
    if (json) {
      const patch: Partial<DocumentTaskSlots> = {};
      if (typeof json.customer_name === "string") {
        patch.customer_name = sanitizeDocumentCustomerSlot(json.customer_name, message);
      }
      if (json.line_items) patch.line_items = normalizeLineItems(json.line_items);
      for (const key of [
        "valid_until",
        "issue_date",
        "due_date",
        "currency_code",
        "notes_internal",
        "reason",
        "offer_number",
        "order_number",
        "invoice_number",
        "project_name",
      ] as const) {
        if (typeof json[key] === "string") patch[key] = json[key];
      }
      const grounded = groundExtractedSlots(patch, message);
      // Was das Modell übersieht, kann die Heuristik noch finden.
      return { ...extractSlotsHeuristic(message), ...grounded };
    }
  } catch (err) {
    if (!(err instanceof LocalLlmError)) {
      // fall through to heuristic
    }
  }
  return extractSlotsHeuristic(message);
}

async function resolveEntities(
  supabase: SupabaseClient,
  tenantId: string,
  taskType: DocumentTaskType,
  slots: DocumentTaskSlots,
  resolved: ResolvedEntities
): Promise<ResolvedEntities> {
  const next = { ...resolved };

  if (!next.customer_id && slots.customer_name) {
    const res = await resolveDocumentTaskCustomer(supabase, tenantId, slots.customer_name);
    if (res.status === "resolved") {
      next.customer_id = res.id;
      next.customer_name = res.label;
    }
  }

  if (next.customer_id && !next.customer_name) {
    const c = await resolveCustomerById(supabase, next.customer_id);
    if (c) next.customer_name = c.label;
  }

  if (
    (taskType === "order" || taskType === "invoice") &&
    !next.offer_id &&
    slots.offer_number
  ) {
    const res = await resolveOfferByNumber(
      supabase,
      tenantId,
      next.customer_id,
      slots.offer_number
    );
    if (res.status === "resolved") {
      next.offer_id = res.id;
      next.offer_number = res.label;
    }
  }

  if (
    (taskType === "credit_note" || taskType === "invoice") &&
    !next.invoice_id &&
    slots.invoice_number
  ) {
    const res = await resolveInvoiceByNumber(
      supabase,
      tenantId,
      next.customer_id,
      slots.invoice_number
    );
    if (res.status === "resolved") {
      next.invoice_id = res.id;
      next.invoice_number = res.label;
    }
  }

  if (!next.project_id && slots.project_name) {
    const res = await resolveProjectByName(supabase, tenantId, slots.project_name);
    if (res.status === "resolved") {
      next.project_id = res.id;
      next.project_name = res.label;
    }
  }

  return next;
}

async function checkPendingDisambiguation(
  supabase: SupabaseClient,
  tenantId: string,
  task: AiTaskRow
): Promise<PendingPick | null> {
  const slots = task.slots ?? {};
  const resolved = task.resolved_entities ?? {};

  if (!resolved.customer_id && slots.customer_name) {
    const res = await resolveDocumentTaskCustomer(supabase, tenantId, slots.customer_name);
    if (res.status === "ambiguous") {
      return { field: "customer_pick", options: res.options };
    }
    if (res.status === "not_found") {
      return null;
    }
  }

  if (
    (task.task_type === "order" || task.task_type === "invoice") &&
    !resolved.offer_id &&
    slots.offer_number
  ) {
    const res = await resolveOfferByNumber(
      supabase,
      tenantId,
      resolved.customer_id,
      slots.offer_number
    );
    if (res.status === "ambiguous") {
      return { field: "offer_pick", options: res.options };
    }
  }

  if (
    (task.task_type === "credit_note" || task.task_type === "invoice") &&
    !resolved.invoice_id &&
    slots.invoice_number
  ) {
    const res = await resolveInvoiceByNumber(
      supabase,
      tenantId,
      resolved.customer_id,
      slots.invoice_number
    );
    if (res.status === "ambiguous") {
      return { field: "invoice_pick", options: res.options };
    }
  }

  if (!resolved.project_id && slots.project_name) {
    const res = await resolveProjectByName(supabase, tenantId, slots.project_name);
    if (res.status === "ambiguous") {
      return { field: "project_pick", options: res.options };
    }
  }

  return null;
}

function applyPick(
  resolved: ResolvedEntities,
  field: MissingField,
  selected: { id: string; label: string }
): void {
  switch (field) {
    case "customer_pick":
      resolved.customer_id = selected.id;
      resolved.customer_name = selected.label;
      break;
    case "offer_pick":
      resolved.offer_id = selected.id;
      resolved.offer_number = selected.label;
      break;
    case "invoice_pick":
      resolved.invoice_id = selected.id;
      resolved.invoice_number = selected.label;
      break;
    case "project_pick":
      resolved.project_id = selected.id;
      resolved.project_name = selected.label;
      break;
    default:
      break;
  }
}

function buildProgress(task: AiTaskRow) {
  const { filled, total } = computeProgress(
    task.task_type,
    task.slots ?? {},
    task.resolved_entities ?? {}
  );
  return {
    filled,
    total,
    label: `${DOCUMENT_TASK_TYPE_LABELS[task.task_type]} · ${filled}/${total} Felder`,
  };
}

function buildCompletedResponse(task: AiTaskRow): TaskTurnResult {
  if (task.status === "completed" && task.result_entity_id) {
    return {
      taskId: task.id,
      status: task.status,
      taskType: task.task_type,
      assistantMessage: `Dieser Vorgang ist bereits abgeschlossen. [Dokument öffnen](${documentEntityHref(task.task_type, task.result_entity_id)})`,
      taskPayload: {
        kind: "task_completed",
        entityType: task.result_entity_type ?? documentEntityType(task.task_type),
        entityId: task.result_entity_id,
        href: documentEntityHref(task.task_type, task.result_entity_id),
      },
    };
  }
  return {
    taskId: task.id,
    status: task.status as DocumentTaskStatus,
    taskType: task.task_type,
    assistantMessage: "Dieser Vorgang ist beendet.",
  };
}

export async function startContinuationTask(input: {
  supabase: SupabaseClient;
  tenantId: string;
  userId: string;
  chatSessionId: string;
  parentTaskId: string;
  nextTaskType: DocumentTaskType;
}): Promise<TaskTurnResult> {
  return startOrRouteDocumentTask({
    supabase: input.supabase,
    tenantId: input.tenantId,
    userId: input.userId,
    chatSessionId: input.chatSessionId,
    message: `${DOCUMENT_TASK_TYPE_LABELS[input.nextTaskType]} aus vorherigem Dokument erstellen`,
    taskType: input.nextTaskType,
    parentTaskId: input.parentTaskId,
  });
}
