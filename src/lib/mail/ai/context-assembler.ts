import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { loadEntityLinks, loadMessageDetail, loadThreadMessages } from "@/lib/mail/queries";

/**
 * Kontext-Assembler: baut den begrenzten Geschaeftskontext fuer das lokale LLM.
 * Strikt serverseitig; das LLM sieht nur dieses JSON — nie Credentials,
 * nie Provider, nie Rohdaten ausserhalb der RLS-gefilterten Queries.
 */

const MAX_THREAD_MESSAGES = 8;
const MAX_BODY_CHARS = 2000;

export type MailAiContext = {
  message: {
    subject: string;
    from: string | null;
    date: string | null;
    body: string;
  };
  thread: Array<{ from: string | null; date: string | null; snippet: string }>;
  linkedEntities: Array<{ type: string; label: string; details?: Record<string, unknown> }>;
};

async function loadEntityDetails(
  supabase: SupabaseClient,
  entityType: string,
  entityId: string,
): Promise<Record<string, unknown> | undefined> {
  try {
    switch (entityType) {
      case "customer": {
        const { data } = await supabase
          .schema("finance")
          .from("customers")
          .select("name, customer_number, status")
          .eq("id", entityId)
          .maybeSingle();
        if (!data) return undefined;
        const { count } = await supabase
          .schema("finance")
          .from("invoices")
          .select("id", { count: "exact", head: true })
          .eq("customer_id", entityId)
          .in("status", ["open", "sent", "overdue"]);
        return { ...data, offene_rechnungen: count ?? 0 };
      }
      case "supplier": {
        const { data } = await supabase
          .schema("finance")
          .from("vendors")
          .select("name, vendor_number, status")
          .eq("id", entityId)
          .maybeSingle();
        return data ?? undefined;
      }
      case "project": {
        const { data } = await supabase
          .from("projects")
          .select("name, code, is_active")
          .eq("id", entityId)
          .maybeSingle();
        return data ?? undefined;
      }
      case "invoice": {
        const { data } = await supabase
          .schema("finance")
          .from("invoices")
          .select("invoice_number, status, invoice_date, due_date")
          .eq("id", entityId)
          .maybeSingle();
        return data ?? undefined;
      }
      case "offer": {
        const { data } = await supabase
          .schema("finance")
          .from("offers")
          .select("offer_number, status")
          .eq("id", entityId)
          .maybeSingle();
        return data ?? undefined;
      }
      case "lead": {
        const { data } = await supabase
          .schema("crm")
          .from("leads")
          .select("company, contact_name, priority, score_band")
          .eq("id", entityId)
          .maybeSingle();
        return data ?? undefined;
      }
      default:
        return undefined;
    }
  } catch {
    return undefined;
  }
}

export async function assembleMailAiContext(
  supabase: SupabaseClient,
  messageId: string,
): Promise<MailAiContext | null> {
  const message = await loadMessageDetail(supabase, messageId);
  if (!message) return null;

  const body = (message.body_text ?? message.body_html?.replace(/<[^>]+>/g, " ") ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_BODY_CHARS);

  // Thread-Verlauf (aeltere Nachrichten als Snippets)
  let thread: MailAiContext["thread"] = [];
  if (message.thread_id) {
    const threadMessages = await loadThreadMessages(supabase, message.thread_id);
    thread = threadMessages
      .filter((m) => m.id !== messageId)
      .slice(-MAX_THREAD_MESSAGES)
      .map((m) => ({
        from: m.from_name ?? m.from_address,
        date: m.received_at ?? m.sent_at,
        snippet: (m.snippet ?? "").slice(0, 200),
      }));
  }

  // Verknuepfte Objekte + Labels + typspezifische Details
  const links = await loadEntityLinks(supabase, messageId);
  const activeLinks = links.filter((l) => !l.is_suggestion);
  const { data: labelRows } = await supabase
    .schema("mail")
    .rpc("resolve_link_labels", {
      p_links: activeLinks.map((l) => ({ entity_type: l.entity_type, entity_id: l.entity_id })),
    });
  const labelMap = new Map(
    ((labelRows as Array<{ entity_type: string; entity_id: string; label: string }>) ?? []).map(
      (r) => [`${r.entity_type}:${String(r.entity_id).toLowerCase()}`, r.label],
    ),
  );

  const linkedEntities: MailAiContext["linkedEntities"] = [];
  for (const link of activeLinks.slice(0, 6)) {
    linkedEntities.push({
      type: link.entity_type,
      label: labelMap.get(`${link.entity_type}:${link.entity_id.toLowerCase()}`) ?? link.entity_label ?? link.entity_id,
      details: await loadEntityDetails(supabase, link.entity_type, link.entity_id),
    });
  }

  return {
    message: {
      subject: message.subject,
      from: message.from_name ?? message.from_address,
      date: message.received_at ?? message.sent_at,
      body,
    },
    thread,
    linkedEntities,
  };
}
