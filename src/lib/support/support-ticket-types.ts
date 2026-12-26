export type SupportTicketType =
  | "bug"
  | "question"
  | "feature_request"
  | "problem"
  | "billing_plan"
  | "license_unbind_request";

export type SupportTicketStatus =
  | "open"
  | "waiting_customer"
  | "waiting_support"
  | "resolved"
  | "closed";

export type SupportAuthorType = "customer" | "support" | "system";

export type SupportSyncStatus = "pending" | "synced" | "failed";

export type SupportTicketRow = {
  id: string;
  tenant_id: string;
  hub_ticket_id: string | null;
  created_by: string;
  type: string;
  module: string;
  subject: string;
  status: SupportTicketStatus;
  diagnostics_json: Record<string, unknown>;
  sync_status: SupportSyncStatus;
  sync_error: string | null;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
};

export type SupportMessageRow = {
  id: string;
  ticket_id: string;
  hub_message_id: string | null;
  author_type: SupportAuthorType;
  author_user_id: string | null;
  body: string;
  created_at: string;
};

export type SupportAttachmentRow = {
  id: string;
  message_id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  storage_bucket: string;
  storage_path: string;
  hub_storage_ref: string | null;
};

export type HubConfig = {
  hubUrl: string;
  instanceKey: string;
  installationId: string | null;
};

export type CreateTicketInput = {
  type: SupportTicketType;
  module: string;
  subject: string;
  description: string;
  diagnostics: Record<string, unknown>;
};

export type HubAttachmentMeta = {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  storageMode: "hub";
  storageRef: string;
};
