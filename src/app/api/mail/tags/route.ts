import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { loadMailTags } from "@/lib/mail/queries";
import { DEFAULT_MAIL_TAG_COLOR, isMailTagColor, normalizeMailTagName } from "@/lib/mail/tags";
import type { MailTag } from "@/lib/mail/types";

export const dynamic = "force-dynamic";

const TAG_COLUMNS = "id, name, color, is_system, sort_order";

/** Tag-Katalog des Mandanten (legt den Standard-Tag an, falls er fehlt). */
export async function GET() {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;

  const tags = await loadMailTags(ctx.supabase, ctx.tenantId);
  return NextResponse.json({ tags });
}

export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as {
    name?: string;
    color?: string;
  } | null;
  const name = normalizeMailTagName(body?.name ?? "");
  if (!name) return NextResponse.json({ error: "name required" }, { status: 400 });
  const color = body?.color && isMailTagColor(body.color) ? body.color : DEFAULT_MAIL_TAG_COLOR;

  const { data, error } = await ctx.supabase
    .schema("mail")
    .from("email_tags")
    .insert({ tenant_id: ctx.tenantId, name, color })
    .select(TAG_COLUMNS)
    .maybeSingle();

  if (error) {
    // Gleichnamiger Tag existiert bereits — vorhandenen zurueckgeben
    const existing = await findTagByName(ctx.supabase, name);
    if (existing) return NextResponse.json({ tag: existing });
    return NextResponse.json({ error: error.message }, { status: 422 });
  }

  return NextResponse.json({ tag: data as MailTag });
}

/**
 * Tag loeschen. Der Standard-Tag ist per RLS geschuetzt. Der Name wird
 * zusaetzlich aus allen Nachrichten entfernt, damit keine Waisen bleiben.
 */
export async function DELETE(request: NextRequest) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as { tagId?: string } | null;
  if (!body?.tagId) return NextResponse.json({ error: "tagId required" }, { status: 400 });

  const { data: tag } = await ctx.supabase
    .schema("mail")
    .from("email_tags")
    .select("id, name, is_system")
    .eq("id", body.tagId)
    .maybeSingle();
  if (!tag) return NextResponse.json({ error: "not found" }, { status: 404 });

  const row = tag as { name: string; is_system: boolean };
  if (row.is_system) return NextResponse.json({ error: "system tag" }, { status: 409 });

  const { error } = await ctx.supabase
    .schema("mail")
    .from("email_tags")
    .delete()
    .eq("id", body.tagId);
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });

  await removeTagFromMessages(ctx.supabase, row.name);
  return NextResponse.json({ ok: true });
}

async function findTagByName(
  supabase: SupabaseClient,
  name: string,
): Promise<MailTag | null> {
  const { data } = await supabase.schema("mail").from("email_tags").select(TAG_COLUMNS);
  const lowered = name.toLowerCase();
  return (
    ((data as MailTag[]) ?? []).find((tag) => tag.name.toLowerCase() === lowered) ?? null
  );
}

async function removeTagFromMessages(supabase: SupabaseClient, name: string): Promise<void> {
  const { data } = await supabase
    .schema("mail")
    .from("email_messages")
    .select("id, categories")
    .contains("categories", [name]);

  for (const entry of (data as Array<{ id: string; categories: string[] }>) ?? []) {
    await supabase
      .schema("mail")
      .from("email_messages")
      .update({ categories: entry.categories.filter((category) => category !== name) })
      .eq("id", entry.id);
  }
}
