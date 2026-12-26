import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";

export const dynamic = "force-dynamic";

/**
 * Empfänger-Autocomplete: sucht E-Mail-Adressen über alle Stammdatenquellen
 * (Kunden, Lieferanten, Kontakte, Leads, Mitarbeiter, frühere Mail-Kontakte).
 * Tenant-scoped über den RLS-Client; liefert optional entityType/entityId für
 * die spätere Zuordnung beim Versand.
 */

type Suggestion = {
  address: string;
  name: string | null;
  source: string;
  entityType?: string;
  entityId?: string;
};

const EMAIL_RE = /.+@.+\..+/;

export async function GET(request: NextRequest) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;

  const raw = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  // PostgREST-Filter-Zeichen entschärfen (Komma/Klammern/Prozent brechen or()).
  const q = raw.replace(/[,()%\\*]/g, " ").trim();
  if (q.length < 2) return NextResponse.json({ suggestions: [] });

  const sb = ctx.supabase;
  const like = `%${q}%`;
  const perSource = 6;

  const results = await Promise.allSettled([
    sb.schema("finance").from("customers").select("id, name, email, invoice_email")
      .or(`email.ilike.${like},invoice_email.ilike.${like},name.ilike.${like}`).limit(perSource),
    sb.schema("finance").from("customer_contacts").select("id, name, email")
      .or(`email.ilike.${like},name.ilike.${like}`).limit(perSource),
    sb.schema("finance").from("vendors").select("id, name, email")
      .or(`email.ilike.${like},name.ilike.${like}`).limit(perSource),
    sb.schema("finance").from("vendor_contacts").select("id, name, email")
      .or(`email.ilike.${like},name.ilike.${like}`).limit(perSource),
    sb.schema("finance").from("free_contacts").select("id, name, email")
      .or(`email.ilike.${like},name.ilike.${like}`).limit(perSource),
    sb.schema("crm").from("leads").select("id, contact_name, email")
      .or(`email.ilike.${like},contact_name.ilike.${like}`).limit(perSource),
    sb.from("hr_core_employees").select("id, first_name, last_name, work_email, email")
      .or(`work_email.ilike.${like},email.ilike.${like},first_name.ilike.${like},last_name.ilike.${like}`).limit(perSource),
    sb.schema("mail").from("contacts").select("id, display_name, emails")
      .ilike("display_name", like).limit(perSource),
  ]);

  const seen = new Set<string>();
  const suggestions: Suggestion[] = [];
  const add = (
    address: string | null | undefined,
    name: string | null,
    source: string,
    entityType?: string,
    entityId?: string,
  ) => {
    const addr = (address ?? "").trim();
    if (!EMAIL_RE.test(addr)) return;
    const key = addr.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    suggestions.push({ address: addr, name: name || null, source, entityType, entityId });
  };

  const rows = (i: number): Array<Record<string, unknown>> => {
    const r = results[i];
    return r.status === "fulfilled" ? ((r.value.data as Array<Record<string, unknown>>) ?? []) : [];
  };

  rows(0).forEach((r) => {
    add(r.email as string, r.name as string, "customer", "customer", r.id as string);
    add(r.invoice_email as string, r.name as string, "customer", "customer", r.id as string);
  });
  rows(1).forEach((r) => add(r.email as string, r.name as string, "customer_contact", "customer_contact", r.id as string));
  rows(2).forEach((r) => add(r.email as string, r.name as string, "vendor", "supplier", r.id as string));
  rows(3).forEach((r) => add(r.email as string, r.name as string, "vendor_contact", "vendor_contact", r.id as string));
  rows(4).forEach((r) => add(r.email as string, r.name as string, "free_contact"));
  rows(5).forEach((r) => add(r.email as string, r.contact_name as string, "lead", "lead", r.id as string));
  rows(6).forEach((r) => {
    const name = [r.first_name, r.last_name].filter(Boolean).join(" ") || null;
    add(r.work_email as string, name, "employee");
    add(r.email as string, name, "employee");
  });
  rows(7).forEach((r) => {
    const emails = Array.isArray(r.emails) ? (r.emails as unknown[]) : [];
    emails.forEach((e) => {
      const addr = typeof e === "string" ? e : ((e as { address?: string; email?: string })?.address ?? (e as { email?: string })?.email);
      add(addr, r.display_name as string, "contact");
    });
  });

  const ql = q.toLowerCase();
  suggestions.sort((a, b) => {
    const aStarts = a.address.toLowerCase().startsWith(ql) ? 0 : 1;
    const bStarts = b.address.toLowerCase().startsWith(ql) ? 0 : 1;
    return aStarts - bStarts;
  });

  return NextResponse.json({ suggestions: suggestions.slice(0, 10) });
}
