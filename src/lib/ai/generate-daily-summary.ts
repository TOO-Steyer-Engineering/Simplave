"use server";

import { createClient } from "@/lib/database/server";
import {
  hasAnyPermission,
  hasPermission,
  PERMISSION_KEYS,
} from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { loadProjectsHubDashboardKpis } from "@/lib/projects/projects-dashboard-hub-kpis";
import { getFinanceOverviewAggregates } from "@/lib/finance/finance-overview-aggregates";
import { getDunningEligibleAggregatesForFilters } from "@/lib/finance/open-items-service";
import { getTenantAiAssistMode, isAiDraftingEnabled } from "./ai-assist-policy";
import { buildDailySummaryPrompt, type DailySummaryPromptInput } from "./prompts/daily-summary";
import { generateLocalCompletion, LocalLlmError } from "./local-llm-client";

export type GenerateDailySummaryResult =
  | { ok: true; text: string; model: string | null }
  | { ok: false; error: string };

async function safeCount(
  query: PromiseLike<{ count: number | null; error: unknown }>
): Promise<number> {
  try {
    const { count, error } = await query;
    return error ? 0 : count ?? 0;
  } catch {
    return 0;
  }
}

/**
 * Erzeugt lokal eine modulübergreifende Tageszusammenfassung (Projekte, Finanzen,
 * Personal). Finanzthemen werden nur einbezogen, wenn der Nutzer finance.read+ hat.
 * RLS-Session-Client, lokales Modell. Ergebnis wird nicht persistiert.
 */
export async function generateDailySummary(): Promise<GenerateDailySummaryResult> {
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

  const [canFinance, canProjects, canHr] = await Promise.all([
    hasAnyPermission(supabase, ["finance.read", "finance.write", "finance.manage"]).catch(() => false),
    hasAnyPermission(supabase, ["projects.read", "projects.write", "projects.manage"]).catch(() => false),
    hasAnyPermission(supabase, ["hr.read", "hr.write", "hr.manage"]).catch(() => false),
  ]);

  const today = new Date().toISOString().slice(0, 10);

  // Projekte (nur wenn berechtigt)
  let projects: DailySummaryPromptInput["projects"] = null;
  if (canProjects) {
    const [hubKpis, activeCount] = await Promise.all([
      loadProjectsHubDashboardKpis(supabase, tenantId).catch(() => ({
        overdueOpenMilestones: 0,
        pendingInvoiceApprovals: 0,
      })),
      safeCount(
        supabase
          .from("projects")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", tenantId)
          .eq("is_active", true)
      ),
    ]);
    projects = {
      activeCount,
      overdueOpenMilestones: hubKpis.overdueOpenMilestones,
      pendingInvoiceApprovals: hubKpis.pendingInvoiceApprovals,
    };
  }

  // Finanzen (nur wenn berechtigt – Kostenschutz)
  let finance: DailySummaryPromptInput["finance"] = null;
  if (canFinance) {
    try {
      const [aggregates, dunningEligible] = await Promise.all([
        getFinanceOverviewAggregates(supabase, tenantId),
        getDunningEligibleAggregatesForFilters(supabase, tenantId, {}),
      ]);
      finance = {
        openInvoiceCount: aggregates.invoices.openCount,
        overdueInvoiceCount: aggregates.invoices.overdueCount,
        openDunningCount: aggregates.dunning.openCount,
        dunningEligibleCount: dunningEligible.eligibleCount,
      };
    } catch {
      finance = null;
    }
  }

  // Personal (nur wenn berechtigt)
  let hr: DailySummaryPromptInput["hr"] = null;
  if (canHr) {
    const [activeEmployees, openPayrollPeriods, expiringQualifications, pendingOnboardings] =
      await Promise.all([
        safeCount(
          supabase
            .from("hr_core_employees")
            .select("id", { count: "exact", head: true })
            .eq("is_active", true)
        ),
        safeCount(
          supabase
            .from("hr_core_pay_periods")
            .select("id", { count: "exact", head: true })
            .eq("status", "OPEN")
        ),
        safeCount(
          supabase
            .from("hr_plus_employee_qualifications")
            .select("id", { count: "exact", head: true })
            .eq("status", "EXPIRING")
        ),
        safeCount(
          supabase
            .from("hr_plus_onboarding_checklists")
            .select("id", { count: "exact", head: true })
            .eq("status", "active")
        ),
      ]);
    hr = { activeEmployees, openPayrollPeriods, expiringQualifications, pendingOnboardings };
  }

  if (!projects && !finance && !hr) {
    return { ok: false, error: "no_data" };
  }

  const { system, prompt } = buildDailySummaryPrompt({
    asOf: today,
    includeFinance: canFinance,
    projects,
    finance,
    hr,
  });

  try {
    const result = await generateLocalCompletion({ system, prompt, temperature: 0.2, maxTokens: 1200 });
    return { ok: true, text: result.text, model: result.model };
  } catch (err) {
    if (err instanceof LocalLlmError) return { ok: false, error: `llm_${err.code}` };
    return { ok: false, error: "llm_unknown" };
  }
}
