import type { SupabaseClient } from "@supabase/supabase-js";

import type { RecipientHint } from "./mail-prefill-types";
import type { CustomerRecipientSources } from "./recipient-resolver.types";

const BILLING_ROLE_RE = /billing|accounting|finance|buchhaltung|rechnung/i;

type ContactRow = {
  name: string | null;
  email: string | null;
  phone: string | null;
  role: string | null;
  is_primary: boolean | null;
};

type CustomerRow = {
  id: string;
  name: string;
  email: string | null;
  invoice_email: string | null;
  customer_contacts?: ContactRow[] | null;
};

type EntityLinkRow = {
  entity_type: string;
  message_id: string;
};

type MailMessageRow = {
  id: string;
  sent_at: string | null;
};

type MailRecipientRow = {
  message_id: string;
  kind: "to" | "cc" | "bcc" | "reply_to";
  address: string;
  name: string | null;
};

type LegacyEmailLogRow = {
  to_email: string | null;
  cc_email: string | null;
  created_at: string;
};

function isBillingRole(role: string | null | undefined): boolean {
  if (!role) return false;
  return BILLING_ROLE_RE.test(role);
}

function entityTypesForUsedFor(usedFor: "dunning" | "invoice" | "offer"): Set<string> {
  if (usedFor === "offer") return new Set(["offer", "customer"]);
  if (usedFor === "dunning") return new Set(["dunning", "customer", "invoice"]);
  return new Set(["invoice", "customer", "dunning"]);
}

function mapEntityTypeToUsedFor(entityType: string): RecipientHint["usedFor"] | undefined {
  if (entityType === "invoice") return "invoice";
  if (entityType === "dunning") return "dunning";
  if (entityType === "offer") return "offer";
  return undefined;
}

function splitCcAddresses(raw: string | null | undefined): string[] {
  if (!raw?.trim()) return [];
  return raw
    .split(/[;,]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function pushHistoryEntry(
  map: Map<string, { email: string; name?: string | null; lastUsedAt?: string; usedFor?: RecipientHint["usedFor"] }>,
  email: string | null | undefined,
  name: string | null | undefined,
  lastUsedAt: string | undefined,
  usedFor?: RecipientHint["usedFor"],
) {
  const trimmed = email?.trim();
  if (!trimmed) return;
  const key = trimmed.toLowerCase();
  const existing = map.get(key);
  if (!existing || (lastUsedAt && (!existing.lastUsedAt || lastUsedAt > existing.lastUsedAt))) {
    map.set(key, { email: trimmed, name, lastUsedAt, usedFor: usedFor ?? existing?.usedFor });
  }
}

async function loadEntityLinksForCustomer(
  supabase: SupabaseClient,
  customerId: string,
): Promise<EntityLinkRow[]> {
  const { data, error } = await supabase
    .schema("mail")
    .from("email_entity_links")
    .select("entity_type, message_id")
    .eq("entity_id", customerId)
    .is("unlinked_at", null)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) throw error;
  return (data as EntityLinkRow[]) ?? [];
}

async function loadEntityLinksForInvoices(
  supabase: SupabaseClient,
  customerId: string,
): Promise<EntityLinkRow[]> {
  const { data: invoices, error: invoiceError } = await supabase
    .from("finance_invoices")
    .select("id")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (invoiceError) throw invoiceError;
  const invoiceIds = (invoices ?? []).map((row) => row.id as string);
  if (invoiceIds.length === 0) return [];

  const { data, error } = await supabase
    .schema("mail")
    .from("email_entity_links")
    .select("entity_type, message_id")
    .in("entity_id", invoiceIds)
    .is("unlinked_at", null)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) throw error;
  return (data as EntityLinkRow[]) ?? [];
}

async function loadMailSchemaHistory(
  supabase: SupabaseClient,
  customerId: string,
  usedFor: "dunning" | "invoice" | "offer",
): Promise<{ historyTo: CustomerRecipientSources["historyTo"]; historyCc: CustomerRecipientSources["historyCc"] }> {
  let links = await loadEntityLinksForCustomer(supabase, customerId);
  if (links.length === 0) {
    links = await loadEntityLinksForInvoices(supabase, customerId);
  }

  const allowedEntityTypes = entityTypesForUsedFor(usedFor);
  links = links.filter((link) => allowedEntityTypes.has(link.entity_type));
  if (links.length === 0) return { historyTo: [], historyCc: [] };

  const messageIds = [...new Set(links.map((link) => link.message_id))];
  const { data: messages, error: messageError } = await supabase
    .schema("mail")
    .from("email_messages")
    .select("id, sent_at")
    .in("id", messageIds)
    .eq("direction", "outbound")
    .eq("send_status", "sent")
    .order("sent_at", { ascending: false })
    .limit(20);

  if (messageError) throw messageError;
  const sentMessages = (messages as MailMessageRow[]) ?? [];
  if (sentMessages.length === 0) return { historyTo: [], historyCc: [] };

  const sentAtByMessageId = new Map(sentMessages.map((message) => [message.id, message.sent_at ?? undefined]));
  const sentMessageIds = sentMessages.map((message) => message.id);

  const { data: recipients, error: recipientError } = await supabase
    .schema("mail")
    .from("email_recipients")
    .select("message_id, kind, address, name")
    .in("message_id", sentMessageIds);

  if (recipientError) throw recipientError;

  const entityTypeByMessageId = new Map(links.map((link) => [link.message_id, link.entity_type]));
  const toMap = new Map<
    string,
    { email: string; name?: string | null; lastUsedAt?: string; usedFor?: RecipientHint["usedFor"] }
  >();
  const ccMap = new Map<string, { email: string; name?: string | null; lastUsedAt?: string }>();

  for (const recipient of (recipients as MailRecipientRow[]) ?? []) {
    const sentAt = sentAtByMessageId.get(recipient.message_id);
    const usedForHint = mapEntityTypeToUsedFor(entityTypeByMessageId.get(recipient.message_id) ?? "");
    if (recipient.kind === "to") {
      pushHistoryEntry(toMap, recipient.address, recipient.name, sentAt, usedForHint ?? usedFor);
    } else if (recipient.kind === "cc") {
      pushHistoryEntry(ccMap, recipient.address, recipient.name, sentAt);
    }
  }

  return {
    historyTo: [...toMap.values()],
    historyCc: [...ccMap.values()],
  };
}

async function loadLegacyInvoiceEmailHistory(
  supabase: SupabaseClient,
  customerId: string,
): Promise<{ historyTo: CustomerRecipientSources["historyTo"]; historyCc: CustomerRecipientSources["historyCc"] }> {
  const { data: invoices, error: invoiceError } = await supabase
    .from("finance_invoices")
    .select("id")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (invoiceError) return { historyTo: [], historyCc: [] };
  const invoiceIds = (invoices ?? []).map((row) => row.id as string);
  if (invoiceIds.length === 0) return { historyTo: [], historyCc: [] };

  const { data: logs, error: logError } = await supabase
    .from("finance_invoice_email_logs")
    .select("to_email, cc_email, created_at")
    .in("invoice_id", invoiceIds)
    .order("created_at", { ascending: false })
    .limit(20);

  if (logError || !logs) return { historyTo: [], historyCc: [] };

  const toMap = new Map<
    string,
    { email: string; name?: string | null; lastUsedAt?: string; usedFor?: RecipientHint["usedFor"] }
  >();
  const ccMap = new Map<string, { email: string; name?: string | null; lastUsedAt?: string }>();

  for (const log of logs as LegacyEmailLogRow[]) {
    pushHistoryEntry(toMap, log.to_email, null, log.created_at, "invoice");
    for (const cc of splitCcAddresses(log.cc_email)) {
      pushHistoryEntry(ccMap, cc, null, log.created_at);
    }
  }

  return {
    historyTo: [...toMap.values()],
    historyCc: [...ccMap.values()],
  };
}

async function loadCustomerMailHistory(
  supabase: SupabaseClient,
  customerId: string,
  usedFor: "dunning" | "invoice" | "offer",
): Promise<{ historyTo: CustomerRecipientSources["historyTo"]; historyCc: CustomerRecipientSources["historyCc"] }> {
  try {
    const mailHistory = await loadMailSchemaHistory(supabase, customerId, usedFor);
    if (mailHistory.historyTo.length > 0 || mailHistory.historyCc.length > 0) {
      return mailHistory;
    }
  } catch {
    // Pragmatic fallback for mocks or PostgREST join limitations.
  }

  return loadLegacyInvoiceEmailHistory(supabase, customerId);
}

function mapContacts(contacts: ContactRow[] | null | undefined): {
  primaryContact: CustomerRecipientSources["primaryContact"];
  billingContacts: CustomerRecipientSources["billingContacts"];
} {
  const rows = contacts ?? [];
  const primary = rows.find((contact) => contact.is_primary && contact.email?.trim()) ?? null;
  const billingContacts = rows
    .filter((contact) => contact.email?.trim() && isBillingRole(contact.role))
    .map((contact) => ({
      email: contact.email!.trim(),
      name: contact.name,
      role: contact.role,
    }));

  return {
    primaryContact: primary?.email
      ? { email: primary.email.trim(), name: primary.name, role: primary.role }
      : null,
    billingContacts,
  };
}

export async function loadCustomerRecipientSources(
  supabase: SupabaseClient,
  _tenantId: string,
  customerId: string,
  usedFor: "dunning" | "invoice" | "offer",
): Promise<CustomerRecipientSources> {
  const { data: legacyCustomer, error: legacyError } = await supabase
    .from("finance_customers")
    .select("id, name, email, phone, legal_name")
    .eq("id", customerId)
    .maybeSingle();

  if (!legacyError && legacyCustomer) {
    const row = legacyCustomer as {
      name: string;
      email: string | null;
      phone: string | null;
    };
    const { historyTo, historyCc } = await loadCustomerMailHistory(supabase, customerId, usedFor);
    return {
      invoiceEmail: row.email?.trim() || null,
      customerEmail: row.email?.trim() || null,
      primaryContact: row.email?.trim()
        ? { email: row.email.trim(), name: row.name, role: "Zentrale" }
        : null,
      billingContacts: [],
      historyTo,
      historyCc,
    };
  }

  const { data: customer, error: customerError } = await supabase
    .schema("finance")
    .from("customers")
    .select("id, name, email, invoice_email, customer_contacts(name, email, phone, role, is_primary)")
    .eq("id", customerId)
    .maybeSingle();

  if (customerError || !customer) {
    return {
      invoiceEmail: null,
      customerEmail: null,
      primaryContact: null,
      billingContacts: [],
      historyTo: [],
      historyCc: [],
    };
  }

  const row = customer as CustomerRow;
  const { primaryContact, billingContacts } = mapContacts(row.customer_contacts);
  const { historyTo, historyCc } = await loadCustomerMailHistory(supabase, customerId, usedFor);

  return {
    invoiceEmail: row.invoice_email?.trim() || null,
    customerEmail: row.email?.trim() || null,
    primaryContact,
    billingContacts,
    historyTo,
    historyCc,
  };
}

export async function loadDraftTextById(
  supabase: SupabaseClient,
  draftId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("ai_drafts")
    .select("output")
    .eq("id", draftId)
    .maybeSingle();

  if (error || !data) return null;
  return (data.output as string | null) ?? null;
}
