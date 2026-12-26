import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const ctx = await getMailApiContext("contacts.read");
  if (isApiError(ctx)) return ctx;

  const sp = request.nextUrl.searchParams;
  let query = ctx.supabase
    .schema("mail")
    .from("contacts")
    .select(
      "id, account_id, display_name, first_name, last_name, emails, phones, company, job_title, crm_match_entity_type, crm_match_entity_id, crm_match_confidence, crm_match_confirmed",
    )
    .order("display_name")
    .limit(Math.min(Math.max(Number(sp.get("limit") ?? 100), 1), 500));

  if (sp.get("accountId")) query = query.eq("account_id", sp.get("accountId"));
  const q = sp.get("q")?.trim();
  if (q) query = query.or(`display_name.ilike.%${q}%,company.ilike.%${q}%`);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });
  return NextResponse.json({ contacts: data ?? [] });
}
