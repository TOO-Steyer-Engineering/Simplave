"use server";

import { revalidatePath } from "next/cache";
import { normalizeListCollapsed } from "@/app/(main)/dashboard/projects/_lib/projects-workspace-prefs";
import { Routes } from "@/lib/routes";
import { requireRequestAccessContext } from "@/lib/server/request-context";

export type SetProjectsWorkspaceListCollapsedResult =
  | { ok: true }
  | { ok: false; error: string };

export async function setProjectsWorkspaceListCollapsed(
  collapsed: unknown,
): Promise<SetProjectsWorkspaceListCollapsedResult> {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, user, tenantId } = ctx;
  if (!tenantId) return { ok: false, error: "no-tenant" };

  const list_collapsed = normalizeListCollapsed(collapsed);

  const { error } = await supabase.from("projects_workspace_user_prefs").upsert(
    {
      tenant_id: tenantId,
      user_id: user.id,
      list_collapsed,
    },
    { onConflict: "tenant_id,user_id" },
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath(Routes.projects.root);
  revalidatePath(Routes.projects.root, "layout");
  return { ok: true };
}
