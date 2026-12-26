import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { resolvePartyNumber } from "@/lib/finance/party-number";
import { createServiceRoleClient } from "@/lib/database/server";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SELECT_FIELDS =
  "id, customer_number, name, legal_name, email, phone, address_line1, address_line2, postal_code, city, country_code, is_active";

function mapCustomer(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    customerNumber: (row.customer_number as string) ?? null,
    name: (row.name as string) ?? null,
    legalName: (row.legal_name as string) ?? null,
    email: (row.email as string) ?? null,
    phone: (row.phone as string) ?? null,
    addressLine1: (row.address_line1 as string) ?? null,
    addressLine2: (row.address_line2 as string) ?? null,
    postalCode: (row.postal_code as string) ?? null,
    city: (row.city as string) ?? null,
    countryCode: (row.country_code as string) ?? null,
    isActive: Boolean(row.is_active),
  };
}

/**
 * Listet/sucht Kunden eines Mandanten – Aktion "Get/Search Customers" und Basis
 * für den Trigger "New Customer".
 *
 * Query: tenantId (Pflicht), search (optional), activeOnly (optional), limit
 */
export async function GET(req: Request) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;

  const url = new URL(req.url);
  const tenantId = url.searchParams.get("tenantId")?.trim();
  if (!tenantId) {
    return NextResponse.json(
      { error: "missing_tenant", message: "Parameter tenantId ist erforderlich." },
      { status: 400 },
    );
  }
  const search = url.searchParams.get("search")?.trim();
  const activeOnly = url.searchParams.get("activeOnly") === "true";
  const limit = Math.min(Math.max(1, Number(url.searchParams.get("limit") ?? 200) || 200), 500);

  try {
    const supabase = await createServiceRoleClient();
    let query = supabase
      .from("finance_customers")
      .select(SELECT_FIELDS)
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (activeOnly) query = query.eq("is_active", true);
    if (search) {
      const term = `%${search.replace(/[%_]/gu, "")}%`;
      query = query.or(`name.ilike.${term},customer_number.ilike.${term},email.ilike.${term}`);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: "query_failed", message: error.message }, { status: 500 });
    }
    const customers = (data ?? []).map((row) => mapCustomer(row as Record<string, unknown>));
    return NextResponse.json({ tenantId, count: customers.length, customers });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

/**
 * Legt einen Kunden an oder aktualisiert ihn – Aktion "Create/Update Customer".
 * Bei vorhandener id wird aktualisiert (mit Mandanten-Validierung), sonst neu
 * angelegt.
 *
 * Body: tenantId (Pflicht), id (optional = Update), name (Pflicht bei Anlage),
 * customerNumber, legalName, email, phone, addressLine1/2, postalCode, city,
 * countryCode, isActive
 */
export async function POST(req: Request) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
  if (!tenantId) {
    return NextResponse.json(
      { error: "missing_tenant", message: "Feld tenantId ist erforderlich." },
      { status: 400 },
    );
  }
  const id = typeof body.id === "string" ? body.id.trim() : "";

  const str = (key: string): string | undefined => {
    const v = body[key];
    if (typeof v !== "string") return undefined;
    const t = v.trim();
    return t.length ? t : undefined;
  };

  const fields: Record<string, unknown> = {
    customer_number: str("customerNumber"),
    name: str("name"),
    legal_name: str("legalName"),
    email: str("email"),
    phone: str("phone"),
    address_line1: str("addressLine1"),
    address_line2: str("addressLine2"),
    postal_code: str("postalCode"),
    city: str("city"),
    country_code: str("countryCode"),
  };
  if (typeof body.isActive === "boolean") fields.is_active = body.isActive;
  for (const key of Object.keys(fields)) {
    if (fields[key] === undefined) delete fields[key];
  }

  try {
    const supabase = await createServiceRoleClient();

    if (id) {
      const { data: existing, error: exErr } = await supabase
        .from("finance_customers")
        .select("id, tenant_id")
        .eq("id", id)
        .single();
      if (exErr || !existing) {
        return NextResponse.json({ error: "not_found", message: "Customer not found." }, { status: 404 });
      }
      if ((existing.tenant_id as string) !== tenantId) {
        return NextResponse.json(
          { error: "tenant_mismatch", message: "Customer belongs to a different tenant." },
          { status: 403 },
        );
      }
      const { data: updated, error: updErr } = await supabase
        .from("finance_customers")
        .update(fields)
        .eq("id", id)
        .select(SELECT_FIELDS)
        .single();
      if (updErr) {
        return NextResponse.json({ error: "update_failed", message: updErr.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true, created: false, customer: mapCustomer(updated as Record<string, unknown>) });
    }

    if (!fields.name) {
      return NextResponse.json(
        { error: "missing_name", message: "Feld name ist beim Anlegen erforderlich." },
        { status: 400 },
      );
    }

    if (!fields.customer_number) {
      fields.customer_number = await resolvePartyNumber(supabase, {
        type: "customer",
        tenantId,
        idForFallback: randomUUID(),
      });
    }

    const { data: created, error: insErr } = await supabase
      .from("finance_customers")
      .insert({ tenant_id: tenantId, is_active: true, ...fields })
      .select(SELECT_FIELDS)
      .single();
    if (insErr) {
      return NextResponse.json({ error: "insert_failed", message: insErr.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, created: true, customer: mapCustomer(created as Record<string, unknown>) });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
