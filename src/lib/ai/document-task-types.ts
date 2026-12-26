/** Document-task types for the KI chat assistant (Verkaufsdokumente). */

export type DocumentTaskType = "offer" | "order" | "invoice" | "credit_note";

export type DocumentTaskStatus =
  | "collecting"
  | "confirming"
  | "creating"
  | "completed"
  | "cancelled"
  | "failed";

export type LineItemSlot = {
  description: string;
  quantity: number;
  unit?: string;
  /** Net price in major currency units (e.g. EUR). */
  unit_price_net: number;
  /** Basis points, e.g. 1900 = 19 %. */
  tax_rate_bps: number;
};

export type PickOption = {
  id: string;
  label: string;
  meta?: string;
};

export type DocumentTaskSlots = {
  customer_name?: string;
  line_items?: LineItemSlot[];
  valid_until?: string;
  issue_date?: string;
  due_date?: string;
  currency_code?: string;
  notes_internal?: string;
  reason?: string;
  offer_number?: string;
  order_number?: string;
  invoice_number?: string;
  project_name?: string;
  /** Intern: offene Disambiguierung (persistiert in ai_tasks.slots). */
  _pending_pick?: {
    field: string;
    options: PickOption[];
  };
};

export type ResolvedEntities = {
  customer_id?: string;
  customer_name?: string;
  offer_id?: string;
  offer_number?: string;
  order_id?: string;
  order_number?: string;
  invoice_id?: string;
  invoice_number?: string;
  project_id?: string;
  project_name?: string;
};

export type DocumentPreviewLine = {
  description: string;
  quantity: number;
  unit?: string;
  unitPriceNet: number;
  taxRateBps: number;
  lineNet: number;
  lineTax: number;
  lineGross: number;
};

export type DocumentPreviewVm = {
  taskType: DocumentTaskType;
  customerName: string;
  documentNumber?: string;
  currencyCode: string;
  validUntil?: string;
  issueDate?: string;
  dueDate?: string;
  reason?: string;
  notesInternal?: string;
  linkedOfferNumber?: string;
  linkedOrderNumber?: string;
  linkedInvoiceNumber?: string;
  lines: DocumentPreviewLine[];
  totalNet: number;
  totalTax: number;
  totalGross: number;
};

export type TaskUiHints =
  | {
      type: "pick_one";
      field: string;
      options: PickOption[];
    }
  | {
      type: "preview";
      preview: DocumentPreviewVm;
    }
  | {
      type: "confirm";
      preview: DocumentPreviewVm;
    }
  | {
      type: "continuation";
      nextTaskType: DocumentTaskType;
      parentTaskId: string;
      label: string;
    };

export type TaskChatPayload =
  | { kind: "task_started"; taskType: DocumentTaskType; title: string }
  | { kind: "task_question"; field: string; options?: PickOption[] }
  | { kind: "task_preview"; document: DocumentPreviewVm }
  | {
      kind: "task_completed";
      entityType: string;
      entityId: string;
      href: string;
      documentNumber?: string;
    }
  | { kind: "task_error"; code: string; message: string }
  | {
      kind: "task_continuation";
      nextTaskType: DocumentTaskType;
      parentTaskId: string;
      label: string;
    };

export type TaskProgress = {
  filled: number;
  total: number;
  label: string;
};

export type TaskTurnResult = {
  taskId: string;
  status: DocumentTaskStatus;
  taskType: DocumentTaskType;
  assistantMessage: string;
  uiHints?: TaskUiHints;
  progress?: TaskProgress;
  taskPayload?: TaskChatPayload;
  useChat?: boolean;
};

export type AiTaskRow = {
  id: string;
  tenant_id: string;
  created_by: string;
  chat_session_id: string | null;
  task_type: DocumentTaskType;
  status: DocumentTaskStatus;
  slots: DocumentTaskSlots;
  resolved_entities: ResolvedEntities;
  parent_task_id: string | null;
  result_entity_type: string | null;
  result_entity_id: string | null;
  turn_count: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};

export const DOCUMENT_TASK_TYPE_LABELS: Record<DocumentTaskType, string> = {
  offer: "Angebot",
  order: "Auftrag",
  invoice: "Rechnung",
  credit_note: "Gutschrift",
};

export const CHAIN_NEXT_TASK: Partial<Record<DocumentTaskType, DocumentTaskType>> = {
  offer: "order",
  order: "invoice",
  invoice: "credit_note",
};
