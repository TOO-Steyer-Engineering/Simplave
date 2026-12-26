"use server";

import "server-only";

import { createClient } from "@/lib/database/server";
import { Routes } from "@/lib/routes";
import {
  type AtlasContactHit,
  extractContactSearchQuery,
  formatContactDirectoryBriefing,
  formatContactLookupBriefing,
} from "@/lib/ai/atlas-contact-search";
import { getNodeRedStatus } from "@/lib/automations/nodered.server";

function escapeIlike(q: string): string {
  return q.replace(/[%_\\]/g, "\\$&");
}

export async function searchAtlasContacts(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  query: string,
): Promise<AtlasContactHit[]> {
  const q = query.trim();
  if (!q) return [];
  const pattern = `%${escapeIlike(q)}%`;
  const hits: AtlasContactHit[] = [];

  const [employees, customerContacts, vendorContacts, freeContacts, customers, vendors] =
    await Promise.all([
      supabase
        .from("hr_core_employees")
        .select("id, first_name, last_name, work_email, phone, job_title, code")
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .or(
          `first_name.ilike.${pattern},last_name.ilike.${pattern},work_email.ilike.${pattern},code.ilike.${pattern}`,
        )
        .limit(8),
      supabase
        .schema("finance")
        .from("customer_contacts")
        .select("id, name, email, phone, role, customer_id, customers(name)")
        .eq("tenant_id", tenantId)
        .or(`name.ilike.${pattern},email.ilike.${pattern},phone.ilike.${pattern}`)
        .limit(8),
      supabase
        .schema("finance")
        .from("vendor_contacts")
        .select("id, name, email, phone, role, vendor_id, vendors(name)")
        .eq("tenant_id", tenantId)
        .or(`name.ilike.${pattern},email.ilike.${pattern},phone.ilike.${pattern}`)
        .limit(8),
      supabase
        .schema("finance")
        .from("free_contacts")
        .select("id, name, email, phone, role, organization")
        .eq("tenant_id", tenantId)
        .or(`name.ilike.${pattern},email.ilike.${pattern},organization.ilike.${pattern}`)
        .limit(8),
      supabase
        .from("finance_customers")
        .select("id, name, email, phone, invoice_email")
        .eq("tenant_id", tenantId)
        .or(`name.ilike.${pattern},email.ilike.${pattern},phone.ilike.${pattern}`)
        .limit(5),
      supabase
        .schema("finance")
        .from("vendors")
        .select("id, name, email, phone")
        .eq("tenant_id", tenantId)
        .or(`name.ilike.${pattern},email.ilike.${pattern}`)
        .limit(5),
    ]);

  for (const e of employees.data ?? []) {
    const row = e as {
      id: string;
      first_name: string | null;
      last_name: string | null;
      work_email: string | null;
      phone: string | null;
      job_title: string | null;
    };
    const name = [row.first_name, row.last_name].filter(Boolean).join(" ");
    if (!name) continue;
    hits.push({
      kind: "colleague",
      name,
      email: row.work_email,
      phone: row.phone,
      role: row.job_title,
      detailPath: `/dashboard/hr/hr-core-employees?employee=${encodeURIComponent(row.id)}`,
    });
  }

  for (const c of customerContacts.data ?? []) {
    const row = c as {
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      role: string | null;
      customer_id: string;
      customers: { name: string } | { name: string }[] | null;
    };
    const org = Array.isArray(row.customers) ? row.customers[0]?.name : row.customers?.name;
    hits.push({
      kind: "customer_contact",
      name: row.name,
      organization: org ?? undefined,
      email: row.email,
      phone: row.phone,
      role: row.role,
      detailPath: Routes.finance.contact("customer", row.id),
    });
  }

  for (const v of vendorContacts.data ?? []) {
    const row = v as {
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      role: string | null;
      vendors: { name: string } | { name: string }[] | null;
    };
    const org = Array.isArray(row.vendors) ? row.vendors[0]?.name : row.vendors?.name;
    hits.push({
      kind: "vendor_contact",
      name: row.name,
      organization: org ?? undefined,
      email: row.email,
      phone: row.phone,
      role: row.role,
      detailPath: Routes.finance.contact("vendor", row.id),
    });
  }

  for (const f of freeContacts.data ?? []) {
    const row = f as {
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      role: string | null;
      organization: string | null;
    };
    hits.push({
      kind: "free_contact",
      name: row.name,
      organization: row.organization ?? undefined,
      email: row.email,
      phone: row.phone,
      role: row.role,
      detailPath: Routes.finance.contacts,
    });
  }

  for (const c of customers.data ?? []) {
    const row = c as {
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      invoice_email: string | null;
    };
    hits.push({
      kind: "customer",
      name: row.name,
      email: row.invoice_email ?? row.email,
      phone: row.phone,
      detailPath: `/dashboard/finance/customers/${row.id}`,
    });
  }

  for (const v of vendors.data ?? []) {
    const row = v as { id: string; name: string; email: string | null; phone: string | null };
    hits.push({
      kind: "vendor",
      name: row.name,
      email: row.email,
      phone: row.phone,
      detailPath: `/dashboard/finance/finance-core-vendors/${row.id}`,
    });
  }

  return hits;
}

export async function lookupAtlasContactsFromMessage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  message: string,
): Promise<{ query: string; briefing: string; hits: AtlasContactHit[] } | null> {
  const query = extractContactSearchQuery(message);
  if (!query) return null;
  const hits = await searchAtlasContacts(supabase, tenantId, query);
  return {
    query,
    briefing: formatContactLookupBriefing(query, hits),
    hits,
  };
}

export async function buildAtlasContactDirectoryBriefing(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
): Promise<string> {
  const [customers, vendors] = await Promise.all([
    supabase
      .from("finance_customers")
      .select("id, name, email, phone, invoice_email")
      .eq("tenant_id", tenantId)
      .or("email.not.is.null,phone.not.is.null,invoice_email.not.is.null")
      .order("name")
      .limit(40),
    supabase
      .schema("finance")
      .from("vendors")
      .select("id, name, email, phone")
      .eq("tenant_id", tenantId)
      .or("email.not.is.null,phone.not.is.null")
      .order("name")
      .limit(40),
  ]);

  const companies: {
    name: string;
    kind: string;
    email?: string | null;
    phone?: string | null;
    path: string;
  }[] = [];

  for (const c of customers.data ?? []) {
    const row = c as {
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      invoice_email: string | null;
    };
    companies.push({
      name: row.name,
      kind: "Kunde",
      email: row.invoice_email ?? row.email,
      phone: row.phone,
      path: `/dashboard/finance/customers/${row.id}`,
    });
  }

  for (const v of vendors.data ?? []) {
    const row = v as { id: string; name: string; email: string | null; phone: string | null };
    companies.push({
      name: row.name,
      kind: "Lieferant",
      email: row.email,
      phone: row.phone,
      path: `/dashboard/finance/finance-core-vendors/${row.id}`,
    });
  }

  companies.sort((a, b) => a.name.localeCompare(b.name, "de"));
  return formatContactDirectoryBriefing(companies);
}

export async function buildAtlasAutomationsSection(): Promise<string> {
  try {
    const status = await getNodeRedStatus();
    const { data: workflows } = await (await createClient())
      .schema("automation")
      .from("easy_workflows")
      .select("name, is_active, trigger_kind")
      .order("name")
      .limit(12);

    const wfLines =
      workflows && workflows.length > 0
        ? workflows.map((w) => {
            const row = w as { name: string; is_active: boolean; trigger_kind: string | null };
            return `- ${row.name} [${row.is_active ? "aktiv" : "inaktiv"}] Trigger: ${row.trigger_kind ?? "–"}`;
          })
        : ["- keine Easy Workflows konfiguriert"];

    return [
      "AUTOMATISIERUNGEN:",
      `Node-RED: ${status.enabled ? "aktiviert" : "deaktiviert"}, Container ${status.running ? "läuft" : "gestoppt"}`,
      status.enabled ? `Editor: ${status.editorPath}` : "Zum Aktivieren: Einstellungen → Integrationen → Automatisierungen",
      `Einstellungen: ${Routes.settings.integrations.automations}`,
      "Easy Workflows:",
      ...wfLines,
      "Tipp: Rechnungs-PDF versenden, Mahnungen triggern oder Webhooks — über Easy Workflows ohne Code.",
    ].join("\n");
  } catch {
    return `AUTOMATISIERUNGEN: Status nicht lesbar. Einstellungen: ${Routes.settings.integrations.automations}`;
  }
}
