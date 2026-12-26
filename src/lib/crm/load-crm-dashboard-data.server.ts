import type { CrmDashboardData } from "@/app/(main)/dashboard/crm/CrmDashboardClient";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ensureCrmPipelineStages, loadCrmPipelineStages } from "@/lib/crm/crm-server";

export async function loadCrmDashboardData(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<CrmDashboardData> {
  await ensureCrmPipelineStages(supabase, tenantId);

  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  const [{ data: leads }, { data: opportunities }, { data: offers }, stages] = await Promise.all([
    supabase
      .schema("crm")
      .from("leads")
      .select("id, score_band, status, owner_user_id, stage_id, created_at"),
    supabase
      .schema("crm")
      .from("opportunities")
      .select("id, status, value_minor, probability, owner_user_id, created_at"),
    supabase
      .schema("finance")
      .from("offers")
      .select("id, status, sent_at, created_at"),
    loadCrmPipelineStages(supabase),
  ]);

  const leadRows = leads ?? [];
  const oppRows = opportunities ?? [];
  const offerRows = offers ?? [];

  const newLeadsCount = leadRows.filter((l) => new Date(l.created_at as string) >= weekAgo).length;
  const hotLeadsCount = leadRows.filter(
    (l) => l.score_band === "hot" || l.score_band === "high_close",
  ).length;
  const openOffersCount = offerRows.filter((o) =>
    ["draft", "sent", "negotiation", "request"].includes(String(o.status)),
  ).length;
  const staleOffersCount = offerRows.filter((o) => {
    const sent = o.sent_at as string | null;
    if (!sent) return false;
    const days = (Date.now() - new Date(sent).getTime()) / (1000 * 60 * 60 * 24);
    return days >= 14 && !["accepted", "rejected"].includes(String(o.status));
  }).length;

  const wonLeads = leadRows.filter((l) => l.status === "won").length;
  const closedLeads = leadRows.filter((l) => l.status === "won" || l.status === "lost").length;
  const winRatePercent = closedLeads > 0 ? Math.round((wonLeads / closedLeads) * 100) : 0;

  const forecastMinor = oppRows
    .filter((o) => o.status === "open")
    .reduce(
      (sum, o) => sum + Math.round((Number(o.value_minor) * Number(o.probability)) / 100),
      0,
    );

  const pipelineByStage = stages.map((stage) => ({
    label: stage.label,
    count: leadRows.filter((l) => l.stage_id === stage.id && l.status === "open").length,
  }));

  const volumeByMonthMap = new Map<string, number>();
  for (const o of oppRows) {
    const d = new Date(o.created_at as string);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    volumeByMonthMap.set(key, (volumeByMonthMap.get(key) ?? 0) + Number(o.value_minor));
  }
  const volumeByMonth = [...volumeByMonthMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, valueMinor]) => ({ month, valueMinor }));

  const ownerStats = new Map<string, { won: number; total: number }>();
  for (const l of leadRows) {
    const owner = (l.owner_user_id as string) || "unassigned";
    const cur = ownerStats.get(owner) ?? { won: 0, total: 0 };
    cur.total += 1;
    if (l.status === "won") cur.won += 1;
    ownerStats.set(owner, cur);
  }

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, email")
    .in("id", [...ownerStats.keys()].filter((id) => id !== "unassigned"));

  const profileMap = new Map(
    (profiles ?? []).map((p) => [p.id, (p.display_name as string) || (p.email as string) || p.id]),
  );

  const successByOwner = [...ownerStats.entries()].map(([id, stats]) => ({
    label: id === "unassigned" ? "—" : profileMap.get(id) ?? id.slice(0, 8),
    ...stats,
  }));

  return {
    newLeadsCount,
    hotLeadsCount,
    openOffersCount,
    staleOffersCount,
    winRatePercent,
    forecastMinor,
    pipelineByStage,
    volumeByMonth,
    successByOwner,
  };
}
