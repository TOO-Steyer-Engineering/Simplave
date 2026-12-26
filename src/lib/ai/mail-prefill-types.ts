export type MailHandoffKind = "dunning" | "document_send";

export type RecipientHintSource =
  | "invoice_email"
  | "primary_contact"
  | "customer_email"
  | "history"
  | "role";

export type RecipientHint = {
  email: string;
  name?: string;
  source: RecipientHintSource;
  label: string;
  lastUsedAt?: string;
  usedFor?: "invoice" | "dunning" | "offer";
};

export type MailRecipient = { address: string; name?: string | null };

export type MailHandoffPrepareInput = {
  kind: MailHandoffKind;
  customerId: string;
  dunningLevel?: number;
  documentType?: "offer" | "invoice" | "order" | "credit_note";
  documentId?: string;
  documentNumber?: string;
  draftId?: string;
  draftText?: string;
  customerName?: string;
};

export type MailHandoffPrepareResult = {
  prefill: {
    to: MailRecipient[];
    cc?: MailRecipient[];
    subject: string;
    bodyHtml: string;
    bodyText: string;
    entityLink?: { entityType: string; entityId: string };
    recipientHints: RecipientHint[];
    ccSuggestions: RecipientHint[];
    aiDraftId?: string;
  };
  hints: RecipientHint[];
  blockers: string[];
  canOpen: boolean;
};
