"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { getTenantAiAssistMode, isAiDraftingEnabled } from "./ai-assist-policy";
import { redactOverdueMilestone } from "./redaction";
import { buildProjectRiskPrompt } from "./prompts/project-risk";
import { generateLocalCompletion, LocalLlmError } from "./local-llm-client";
import { insertAiDraft } from "./ai-drafts-service";
import type { AiDraftView } from "@/components/ai/ai-draft-view";

export type GenerateProjectRiskResult =
  | { ok: true; draftId: string; draft: AiDraftView }
  | { ok: false; error: string };

function daysBetweenUtc(fromIso: string, toIso: string): number {
  const from = new Date(fromIso);
  const to = new Date(toIso);
  return Math.floor((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
}

type MilestoneRow = {
  title: string;
  due_date: string | null;
  projects: { name: string | null } | { name: string | null }[] | null;
};

function projectName(row: MilestoneRow): string | null {
  const p = row.projects;
  if (!p) return null;
  return Array.isArray(p) ? p[0]?.name ?? null : p.name ?? null;
}

/**
 * Erzeugt eine interne Risiko-/Verzugs-Zusammenfassung aus ueberfaelligen,
 * offenen Projekt-Meilensteinen. RLS-Session-Client, lokales Modell, Status 'pending'.
 */
export async function generateProjectRiskSummary(): Promise<GenerateProjectRiskResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };

  if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) {
    return { ok: false, error: "forbidden" };
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const mode = await getTenantAiAssistMode(supabase, tenantId);
  if (!isAiDraftingEnabled(mode)) return { ok: false, error: "ai_disabled_for_tenant" };

  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("project_milestones")
    .select("title, due_date, projects(name)")
    .eq("tenant_id", tenantId)
    .is("completed_at", null)
    .not("due_date", "is", null)
    .lt("due_date", today)
    .order("due_date", { ascending: true })
    .limit(200);

  if (error) return { ok: false, error: error.message };

  const rows = (data ?? []) as MilestoneRow[];
  if (rows.length === 0) return { ok: false, error: "no_overdue_milestones" };

  const redacted = rows.map((r) =>
    redactOverdueMilestone(
      {
        projectName: projectName(r),
        milestoneTitle: r.title,
        dueDate: r.due_date,
        daysOverdue: r.due_date ? daysBetweenUtc(r.due_date, today) : 0,
      },
      { maskCustomerNames: false }
    )
  );

  const { system, prompt } = buildProjectRiskPrompt({ overdueMilestones: redacted, asOf: today });

  let output: string;
  let model: string | null = null;
  try {
    const result = await generateLocalCompletion({ system, prompt, temperature: 0.2, maxTokens: 1000 });
    output = result.text;
    model = result.model;
  } catch (err) {
    if (err instanceof LocalLlmError) return { ok: false, error: `llm_${err.code}` };
    return { ok: false, error: "llm_unknown" };
  }

  const inserted = await insertAiDraft(supabase, {
    tenantId,
    scope: "project_risk",
    entityId: null,
    inputSnapshot: { asOf: today, overdueMilestones: redacted },
    output,
    model,
    createdBy: user.id,
  });
  if (!inserted.ok) return { ok: false, error: inserted.error };

  const draft: AiDraftView = {
    id: inserted.id,
    scope: "project_risk",
    output,
    status: "pending",
    model,
    createdAt: new Date().toISOString(),
    entityLabel: null,
    entityId: null,
    dunningLevel: null,
  };

  revalidatePath("/dashboard/projects");
  return { ok: true, draftId: inserted.id, draft };
}
