"use server";

import { createClient } from "@/lib/database/server";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import {
  emptyDesignboardDocument,
  normalizeDesignboardTitle,
  parseDesignboardDocument,
  type DesignboardDocument,
} from "@/lib/designbook/board-document";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type DesignboardSummary = {
  id: string;
  title: string;
  updated_at: string;
  project_id: string | null;
  project_name: string | null;
};

type Fail = { ok: false; error: "auth" | "tenant" | "forbidden" | "invalid" | "not_found" };

async function requireWrite() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "auth" as const };
  const tenantId = await getSessionTenantId();
  if (!tenantId) return { ok: false as const, error: "tenant" as const };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.NOTES_WRITE))) {
    return { ok: false as const, error: "forbidden" as const };
  }
  return { ok: true as const, supabase, userId: user.id };
}

async function requireRead() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "auth" as const };
  const tenantId = await getSessionTenantId();
  if (!tenantId) return { ok: false as const, error: "tenant" as const };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.NOTES_READ))) {
    return { ok: false as const, error: "forbidden" as const };
  }
  return { ok: true as const, supabase };
}

export async function createDesignboard(
  title: string,
): Promise<{ ok: true; board: DesignboardSummary } | Fail> {
  const ctx = await requireWrite();
  if (!ctx.ok) return ctx;
  const document = emptyDesignboardDocument();
  const { data, error } = await ctx.supabase
    .schema("notes")
    .from("boards")
    .insert({
      owner_id: ctx.userId,
      title: normalizeDesignboardTitle(title),
      document,
      created_by: ctx.userId,
      updated_by: ctx.userId,
    })
    .select("id, title, updated_at")
    .single();
  if (error || !data) return { ok: false, error: "invalid" };
  return {
    ok: true,
    board: {
      id: data.id as string,
      title: data.title as string,
      updated_at: data.updated_at as string,
      project_id: null,
      project_name: null,
    },
  };
}

export async function getDesignboard(
  id: string,
): Promise<{ ok: true; document: DesignboardDocument; title: string } | Fail> {
  if (!UUID_RE.test(id)) return { ok: false, error: "invalid" };
  const ctx = await requireRead();
  if (!ctx.ok) return ctx;
  const { data, error } = await ctx.supabase
    .schema("notes")
    .from("boards")
    .select("title, document")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return { ok: false, error: "not_found" };
  const document = parseDesignboardDocument(data.document) ?? emptyDesignboardDocument();
  return { ok: true, document, title: (data.title as string) ?? "" };
}

export async function saveDesignboard(
  id: string,
  raw: unknown,
  title?: string,
): Promise<{ ok: true } | Fail> {
  if (!UUID_RE.test(id)) return { ok: false, error: "invalid" };
  const document = parseDesignboardDocument(raw);
  if (!document) return { ok: false, error: "invalid" };
  const ctx = await requireWrite();
  if (!ctx.ok) return ctx;
  const patch: { document: DesignboardDocument; updated_by: string; title?: string } = {
    document,
    updated_by: ctx.userId,
  };
  if (typeof title === "string") patch.title = normalizeDesignboardTitle(title);
  const { error } = await ctx.supabase.schema("notes").from("boards").update(patch).eq("id", id);
  if (error) return { ok: false, error: "invalid" };
  return { ok: true };
}

export async function renameDesignboard(id: string, title: string): Promise<{ ok: true } | Fail> {
  if (!UUID_RE.test(id)) return { ok: false, error: "invalid" };
  const ctx = await requireWrite();
  if (!ctx.ok) return ctx;
  const { error } = await ctx.supabase
    .schema("notes")
    .from("boards")
    .update({ title: normalizeDesignboardTitle(title), updated_by: ctx.userId })
    .eq("id", id);
  if (error) return { ok: false, error: "invalid" };
  return { ok: true };
}

export async function listDesignboardProjects(): Promise<
  { ok: true; projects: { id: string; name: string }[] } | Fail
> {
  const ctx = await requireRead();
  if (!ctx.ok) return ctx;
  const { data, error } = await ctx.supabase
    .from("projects")
    .select("id, name")
    .order("name", { ascending: true })
    .limit(200);
  if (error) return { ok: false, error: "invalid" };
  return {
    ok: true,
    projects: (data ?? [])
      .map((row) => ({ id: row.id as string, name: ((row.name as string | null) ?? "").trim() }))
      .filter((row) => row.name.length > 0),
  };
}

export async function assignDesignboardProject(
  id: string,
  projectId: string | null,
): Promise<{ ok: true } | Fail> {
  if (!UUID_RE.test(id)) return { ok: false, error: "invalid" };
  if (projectId !== null && !UUID_RE.test(projectId)) return { ok: false, error: "invalid" };
  const ctx = await requireWrite();
  if (!ctx.ok) return ctx;
  if (projectId) {
    const { data } = await ctx.supabase.from("projects").select("id").eq("id", projectId).maybeSingle();
    if (!data) return { ok: false, error: "not_found" };
  }
  const { error } = await ctx.supabase
    .schema("notes")
    .from("boards")
    .update({ project_id: projectId, updated_by: ctx.userId })
    .eq("id", id);
  if (error) return { ok: false, error: "invalid" };
  return { ok: true };
}
