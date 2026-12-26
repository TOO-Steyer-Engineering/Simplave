import type {
  DocumentPreviewVm,
  DocumentTaskType,
  PickOption,
  TaskChatPayload,
  TaskUiHints,
} from "./document-task-types";
import { DOCUMENT_TASK_TYPE_LABELS } from "./document-task-types";

export type TaskApiResponse = {
  ok?: boolean;
  useChat?: boolean;
  taskId?: string;
  status?: string;
  taskType?: DocumentTaskType;
  assistantMessage?: string;
  uiHints?: TaskUiHints;
  progress?: { filled: number; total: number; label: string };
  taskPayload?: TaskChatPayload;
  continuation?: {
    nextTaskType: DocumentTaskType;
    parentTaskId: string;
    label: string;
  } | null;
  message?: string;
  error?: string;
};

export async function postDocumentTaskRoute(input: {
  chatSessionId: string;
  message: string;
  taskType?: DocumentTaskType;
  seedEntities?: import("./document-task-types").ResolvedEntities;
  signal?: AbortSignal;
}): Promise<TaskApiResponse> {
  const res = await fetch("/api/ai/tasks", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chatSessionId: input.chatSessionId,
      message: input.message,
      ...(input.taskType ? { taskType: input.taskType } : {}),
      ...(input.seedEntities ? { seedEntities: input.seedEntities } : {}),
    }),
    signal: input.signal,
  });
  return (await res.json()) as TaskApiResponse;
}

export async function postDocumentTaskTurn(input: {
  taskId: string;
  message: string;
  signal?: AbortSignal;
}): Promise<TaskApiResponse> {
  const res = await fetch(`/api/ai/tasks/${input.taskId}/turn`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: input.message }),
    signal: input.signal,
  });
  return (await res.json()) as TaskApiResponse;
}

export async function postDocumentTaskConfirm(input: {
  taskId: string;
  signal?: AbortSignal;
}): Promise<TaskApiResponse> {
  const res = await fetch(`/api/ai/tasks/${input.taskId}/confirm`, {
    method: "POST",
    signal: input.signal,
  });
  return (await res.json()) as TaskApiResponse;
}

export async function postDocumentTaskCancel(input: {
  taskId: string;
  signal?: AbortSignal;
}): Promise<TaskApiResponse> {
  const res = await fetch(`/api/ai/tasks/${input.taskId}/cancel`, {
    method: "POST",
    signal: input.signal,
  });
  return (await res.json()) as TaskApiResponse;
}

export async function postDocumentTaskContinuation(input: {
  chatSessionId: string;
  parentTaskId: string;
  nextTaskType: DocumentTaskType;
  signal?: AbortSignal;
}): Promise<TaskApiResponse> {
  const res = await fetch("/api/ai/tasks", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chatSessionId: input.chatSessionId,
      message: "Fortsetzen",
      continuation: true,
      parentTaskId: input.parentTaskId,
      nextTaskType: input.nextTaskType,
    }),
    signal: input.signal,
  });
  return (await res.json()) as TaskApiResponse;
}

export async function fetchActiveDocumentTask(
  chatSessionId: string
): Promise<{ id: string; taskType: DocumentTaskType; status: string; progressLabel?: string } | null> {
  const res = await fetch(
    `/api/ai/tasks/active?chatSessionId=${encodeURIComponent(chatSessionId)}`,
    { cache: "no-store" }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { task?: { id: string; taskType: DocumentTaskType; status: string } | null };
  if (!data.task) return null;
  return data.task;
}

export type SessionTaskUi = {
  activeTaskId: string | null;
  taskMeta?: { taskType?: string; progressLabel?: string; status?: string };
  pickOptions?: PickOption[];
  pickField?: string;
  preview?: DocumentPreviewVm;
  showConfirm?: boolean;
  continuation?: {
    nextTaskType: DocumentTaskType;
    parentTaskId: string;
    label: string;
  } | null;
};

export function deriveSessionTaskUi(result: TaskApiResponse): SessionTaskUi {
  const ui: SessionTaskUi = {
    activeTaskId: result.taskId ?? null,
    taskMeta: {
      taskType: result.taskType,
      progressLabel: result.progress?.label,
      status: result.status,
    },
    continuation: result.continuation ?? null,
  };

  if (result.uiHints?.type === "pick_one") {
    ui.pickOptions = result.uiHints.options;
    ui.pickField = result.uiHints.field;
  }
  if (result.uiHints?.type === "preview" || result.uiHints?.type === "confirm") {
    ui.preview = result.uiHints.preview;
    ui.showConfirm = result.uiHints.type === "confirm";
  }
  if (result.uiHints?.type === "continuation") {
    ui.continuation = {
      nextTaskType: result.uiHints.nextTaskType,
      parentTaskId: result.uiHints.parentTaskId,
      label: result.uiHints.label,
    };
  }

  if (result.status === "completed" || result.status === "cancelled") {
    ui.activeTaskId = null;
    ui.pickOptions = undefined;
    ui.preview = undefined;
    ui.showConfirm = false;
  }

  return ui;
}
