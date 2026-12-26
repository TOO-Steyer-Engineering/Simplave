import type { RecipientHint } from "./mail-prefill-types";

export type CustomerRecipientSources = {
  invoiceEmail: string | null;
  customerEmail: string | null;
  primaryContact: { email: string; name?: string | null; role?: string | null } | null;
  billingContacts: Array<{ email: string; name?: string | null; role?: string | null }>;
  historyTo: Array<{
    email: string;
    name?: string | null;
    lastUsedAt?: string;
    usedFor?: RecipientHint["usedFor"];
  }>;
  historyCc: Array<{ email: string; name?: string | null; lastUsedAt?: string }>;
};
